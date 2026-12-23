/**
 * CXC-4: devolver con cheque, y anular cobros que descontaron una retención o usaban una nota de Bancos (la constancia y
 * la nota quedan libres para otro cobro).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcdevoluciones');
});

const anularCobro = async (id: string) => {
  const respuesta = await e.propietario.post(`${RUTA}/cobros/${id}/anular`, { motivo: 'Mal registrado' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

async function crearChequera(): Promise<string> {
  const ruta = `/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}/chequeras`;
  const creada = await e.propietario.post(ruta, { serie: null, desde: 1, hasta: 20 });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  await e.propietario.patch(`/api/bancos/chequeras/${creada.cuerpo.id}/formato`, {
    formatoDeChequeId: null,
    plantillaDeCheque: 'cheque_suelto',
  });
  return creada.cuerpo.id as string;
}

const estadoDelMovimiento = async (id: string) => {
  const [fila] = await comoPropietario<{ vigente: boolean }>(
    'select anulado_en is null and revertido_en is null as vigente from bancos.movimientos where id = $1',
    [id],
  );
  return fila!.vigente;
};

describe('devolver con cheque', () => {
  it('emite el cheque en Bancos, muestra su número y anular la devolución anula el cheque', async () => {
    const factura = await e.facturar('100.00');
    const cobro = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '150.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    });
    const devolucion = await e.propietario.post(`${RUTA}/devoluciones`, {
      clienteId: e.clienteId,
      motivo: 'Pagó de más',
      medio: 'cheque',
      chequeraId: await crearChequera(),
      recibidoPor: 'Juan Quiroa',
      origenes: [{ cobroId: cobro.cuerpo.id, monto: '50.00' }],
    });
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    expect(devolucion.cuerpo).toMatchObject({ medio: 'cheque', referencia: expect.stringContaining('1') });
    const { id, movimientoId } = devolucion.cuerpo;
    expect(await estadoDelMovimiento(movimientoId)).toBe(true);

    const anulada = await e.propietario.post(`${RUTA}/devoluciones/${id}/anular`, { motivo: 'No se entregó' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await estadoDelMovimiento(movimientoId)).toBe(false);
  });
});

describe('anular un cobro con retención', () => {
  const constancia = async (id: string) => {
    const [fila] = await comoPropietario<Record<string, unknown>>(
      'select * from libro_de_ventas.retenciones_recibidas where id = $1',
      [id],
    );
    return fila!;
  };

  it('la constancia vuelve a pendiente sin cambiar y se usa una sola vez en otro cobro', async () => {
    const factura = await e.facturar('11200.00');
    const { id, monto } = factura.retencion!;
    const antes = await constancia(id);
    const cuerpo = { forma: 'solo_retenciones', retenciones: [{ retencionId: id }] };
    const primero = await e.cobrar(cuerpo);
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);
    expect((await constancia(id)).cobro_id).toBe(primero.cuerpo.id);

    await anularCobro(primero.cuerpo.id);
    const despues = await constancia(id);
    const { actualizado_en: _a, actualizado_por: _p, ...datosDespues } = despues;
    const { actualizado_en: _b, actualizado_por: _q, ...datosAntes } = antes;
    expect(datosDespues).toEqual(datosAntes);
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '11200.00' });

    const segundo = await e.cobrar(cuerpo);
    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(201);
    expect(segundo.cuerpo.retenciones).toEqual([expect.objectContaining({ monto })]);
    expect((await e.cobrar(cuerpo)).cuerpo.error.codigo).toBe('retencion_no_disponible');
  });
});

describe('anular un cobro que usaba una nota de Bancos', () => {
  it('la nota sigue vigente y se puede ligar a otro cobro', async () => {
    const factura = await e.facturar('250.00');
    const nota = await e.notaMarcada('250.00');
    const cuerpo = {
      forma: 'nota_ligada',
      medio: 'transferencia',
      movimientoId: nota,
      aplicaciones: [{ cargoId: factura.id, monto: '250.00' }],
    };
    const primero = await e.cobrar(cuerpo);
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);
    await anularCobro(primero.cuerpo.id);
    expect(await estadoDelMovimiento(nota)).toBe(true);
    const segundo = await e.cobrar(cuerpo);
    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(201);
  });
});
