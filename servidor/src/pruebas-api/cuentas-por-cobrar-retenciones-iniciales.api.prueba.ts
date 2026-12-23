/**
 * CXC-6: la retención sobre un saldo inicial se informa al cobrar (también en «solo retenciones»), queda en Libro de
 * ventas con su referencia, hay una vigente por regla y documento, y anular el cobro la deja para otro.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import { cargarSaldo, fijarElInicio, solicitudDeSaldo } from './soporte/escenario-de-saldos-de-clientes.js';
import { RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let numero = 0;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcretinicial');
  await fijarElInicio(e.escenario.cuenta);
});

const cargar = (cambios: Record<string, unknown> = {}) =>
  cargarSaldo(e.propietario, solicitudDeSaldo(e.clienteId, { numero: String((numero += 1)), ...cambios }));
const nueva = (cargoId: string, regla: string, monto: string) => ({ cargoId, regla, base: '10000.00', monto });
const isr = (cargoId: string) => nueva(cargoId, 'isr_opcional_simplificado', '500.00');
const deposito = (cargoId: string, monto: string, extra: Record<string, unknown> = {}) =>
  e.cobrar({
    forma: 'deposito',
    medio: 'transferencia',
    cuentaBancariaId: e.cuentaBancariaId,
    monto,
    aplicaciones: [{ cargoId, monto }],
    ...extra,
  });
const soloRetenciones = (extra: Record<string, unknown>) =>
  e.cobrar({ forma: 'solo_retenciones', aplicaciones: [], ...extra });
const retencionesDe = async (referencia: string) =>
  (await e.propietario.get(`${RUTA_RETENCIONES}?clienteId=${e.clienteId}`)).cuerpo.filter(
    (r: { referenciaDeSaldoInicial: string | null }) => r.referenciaDeSaldoInicial === referencia,
  ) as Array<{ id: string; cobroId: string | null; descontadaEn: string | null }>;
const anular = (cobroId: string) =>
  e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobroId}/anular`, { motivo: 'Mal digitado' });

const cuantosCobros = async () => {
  const [fila] = await comoPropietario<{ total: string }>(
    'select count(*) as total from cuentas_por_cobrar.cobros where empresa_id = $1',
    [e.escenario.cuenta.empresaId],
  );
  return Number(fila!.total);
};

async function conLibroDeVentasApagado(accion: () => Promise<void>): Promise<void> {
  const ruta = `/api/plataforma/cuentas/${e.escenario.cuenta.cuentaId}/modulos/libro-de-ventas`;
  expect((await entorno.soporte.delete(ruta)).estado).toBeLessThan(300);
  try {
    await accion();
  } finally {
    expect((await entorno.soporte.put(ruta)).estado).toBeLessThan(300);
  }
}

describe('retención sobre un saldo inicial', () => {
  it('cobra Q10,520 con ISR e IVA y queda en cero; al anular vuelven a servir una sola vez', async () => {
    const id = await cargar();
    const cobro = await deposito(id, '10520.00', {
      retencionesNuevas: [isr(id), nueva(id, 'iva_otro_agente', '180.00')],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect((await e.documento(id)).saldo).toBe('0.00');

    expect((await anular(cobro.cuerpo.id)).estado).toBeLessThan(300);
    expect((await e.documento(id)).saldo).toBe('11200.00');
    const libres = await retencionesDe(`V-${numero}`);
    expect(libres).toHaveLength(2);
    expect(libres.every(({ descontadaEn, cobroId }) => descontadaEn === null && cobroId === null)).toBe(true);

    const repetida = await soloRetenciones({ retencionesNuevas: [isr(id)] });
    expect(repetida.cuerpo.error.codigo).toBe('retencion_repetida');
    const sinDocumento = await soloRetenciones({ retenciones: [{ retencionId: libres[0]!.id }] });
    expect(sinDocumento.cuerpo.error.codigo).toBe('retencion_sin_documento_elegido');
    const retenciones = libres.map(({ id: retencionId }) => ({ retencionId, cargoId: id }));
    const otraVez = await deposito(id, '10520.00', { retenciones });
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
    const gastada = await soloRetenciones({ retenciones });
    expect(gastada.cuerpo.error.codigo).toBe('retencion_no_disponible');
  });

  it('rechaza «Otro cargo», el documento de otro cliente u origen, la anulada y la que pasa del saldo', async () => {
    const otroCargo = await cargar({ tipo: 'otro_cargo' });
    expect((await soloRetenciones({ retencionesNuevas: [isr(otroCargo)] })).cuerpo.error.codigo).toBe(
      'cargo_sin_documento_de_libro',
    );
    const ajeno = await registrarCliente(e.escenario.cuenta, 'Otro comprador');
    const deOtro = await cargarSaldo(e.propietario, solicitudDeSaldo(ajeno.clienteId, { numero: 'O-1' }));
    expect((await soloRetenciones({ retencionesNuevas: [isr(deOtro)] })).estado).toBeGreaterThanOrEqual(400);
    const corto = await cargar({ saldoPendiente: '100.00' });
    const excede = await soloRetenciones({ retencionesNuevas: [isr(corto)] });
    expect(excede.estado, JSON.stringify(excede.cuerpo)).toBe(422);
    expect(await retencionesDe(`V-${numero}`)).toEqual([]);

    const suelta = await e.propietario.post(RUTA_RETENCIONES, {
      clienteId: e.clienteId,
      referenciaDeSaldoInicial: 'ZZ-9',
      fecha: '2025-11-15',
      regla: 'isr_opcional_simplificado',
      base: '10000.00',
      monto: '500.00',
    });
    expect(suelta.estado, JSON.stringify(suelta.cuerpo)).toBe(201);
    const retencionId = suelta.cuerpo.resultado.id as string;
    const factura = await e.facturar();
    const sobreElLibro = await soloRetenciones({ retenciones: [{ retencionId, cargoId: factura.id }] });
    expect(sobreElLibro.cuerpo.error.codigo).toBe('retencion_sin_cargo_en_la_cartera');
    const id = await cargar();
    const conOtraReferencia = await soloRetenciones({ retenciones: [{ retencionId, cargoId: id }] });
    expect(conOtraReferencia.estado, JSON.stringify(conOtraReferencia.cuerpo)).toBe(201);
    expect(conOtraReferencia.cuerpo.avisos.join(' ')).toContain('no es la del documento');

    expect((await anular(conOtraReferencia.cuerpo.id)).estado).toBeLessThan(300);
    const baja = await e.propietario.post(`${RUTA_RETENCIONES}/${retencionId}/anular`, { motivo: 'No era' });
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBeLessThan(300);
    const anulada = await soloRetenciones({ retenciones: [{ retencionId, cargoId: id }] });
    expect(anulada.cuerpo.error.codigo).toBe('retencion_no_disponible');
  });

  it('con el mes de la factura declarado acepta el ISR, avisa la doble rebaja y guarda solo el número', async () => {
    const declarado = await e.propietario.post('/api/libro-de-compras/periodos/2025-11/declarar', {});
    expect(declarado.estado, JSON.stringify(declarado.cuerpo)).toBe(200);
    const encendido = await e.propietario.post('/api/libro-de-compras/periodos/control/encender', {
      motivo: 'Ya se declaró',
    });
    expect(encendido.estado).toBeLessThan(300);
    const largo = '9'.repeat(30);
    const id = await cargar({ serie: 'S'.repeat(30), numero: largo, saldoPendiente: '10520.00' });
    const cobro = await soloRetenciones({ retencionesNuevas: [isr(id)] });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const avisos = cobro.cuerpo.avisos.join(' ');
    expect(avisos).toContain('menor que el total del documento en Q680.00');
    expect(avisos).toContain('no entra en ningún ISR mensual');
    expect(await retencionesDe(largo)).toHaveLength(1);
  });

  it('sin Libro de ventas no se informa, y no quedan ni el cobro ni la rebaja', async () => {
    const id = await cargar();
    const cobrosAntes = await cuantosCobros();
    await conLibroDeVentasApagado(async () => {
      for (const intento of [
        () => deposito(id, '10700.00', { retencionesNuevas: [isr(id)] }),
        () => soloRetenciones({ retencionesNuevas: [isr(id)] }),
      ]) {
        const respuesta = await intento();
        expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
          codigo: 'libro_de_ventas_necesario',
          mensaje: 'Para informar o descontar una retención hace falta el módulo Libro de ventas.',
        });
      }
    });
    expect(await cuantosCobros()).toBe(cobrosAntes);
    expect((await e.documento(id)).saldo).toBe('11200.00');
  });

  it('sin Libro de ventas no se anula un cobro con retenciones; al reactivarlo, sí', async () => {
    const id = await cargar();
    const cobro = await soloRetenciones({ retencionesNuevas: [isr(id)] });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    await conLibroDeVentasApagado(async () => {
      const rechazo = await anular(cobro.cuerpo.id);
      expect(rechazo.cuerpo.error, JSON.stringify(rechazo.cuerpo)).toMatchObject({
        codigo: 'libro_de_ventas_necesario',
        mensaje: 'Este cobro lleva retenciones. Para anularlo hace falta el módulo Libro de ventas.',
      });
    });
    expect((await e.documento(id)).saldo).toBe('10700.00');
    expect((await retencionesDe(`V-${numero}`))[0]!.cobroId).toBe(cobro.cuerpo.id);

    expect((await anular(cobro.cuerpo.id)).estado).toBeLessThan(300);
    expect((await e.documento(id)).saldo).toBe('11200.00');
  });

  it('sin datos fiscales del mes dice cuál falta', async () => {
    const viejo = await cargar({ fechaEmision: '1990-03-10' });
    await comoPropietario('delete from libro_de_compras.datos_fiscales_de_empresa where empresa_id = $1', [
      e.escenario.cuenta.empresaId,
    ]);
    const cobro = await soloRetenciones({ retencionesNuevas: [isr(viejo)] });
    expect(cobro.cuerpo.error?.mensaje, JSON.stringify(cobro.cuerpo)).toContain('03/1990');
    expect(cobro.cuerpo.error.mensaje).toContain('Libro de compras');
  });
});
