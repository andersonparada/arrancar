/**
 * CXC-4: saldo a favor (ver, aplicar, quitar), devoluciones con Bancos, diferencia menor y anulación de cobros, con sus
 * permisos (lo del cobro directo, en el archivo `-directo`) y el rastro en la auditoría.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcsaldos');
});

/** Un depósito que paga `aplicado` de una factura nueva y deja el resto a favor del cliente. */
async function cobroConSobrante(total: string, depositado: string, aplicado: string) {
  const factura = await e.facturar(total);
  const cobro = await e.cobrar({
    forma: 'deposito',
    medio: 'transferencia',
    monto: depositado,
    cuentaBancariaId: e.cuentaBancariaId,
    aplicaciones: [{ cargoId: factura.id, monto: aplicado }],
  });
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  return { factura, cobro: cobro.cuerpo };
}

const saldoAFavor = async () => (await e.propietario.get(`${RUTA}/clientes/${e.clienteId}/saldo-a-favor`)).cuerpo;

const libreDe = async (cobroId: string) =>
  (await saldoAFavor()).recibos.find((recibo: { cobroId: string }) => recibo.cobroId === cobroId)?.libre ?? '0.00';

const rastro = (recurso: string, registroId: string) =>
  comoPropietario<{ accion: string }>(
    'select accion from core.auditoria where recurso = $1 and registro_id = $2 order by accion',
    [recurso, registroId],
  );

const estadoDelMovimiento = async (id: string) => {
  const [fila] = await comoPropietario<{ estado: string }>(
    `select case when anulado_en is null and revertido_en is null then 'vigente' else 'anulado' end as estado
     from bancos.movimientos where id = $1`,
    [id],
  );
  return fila?.estado ?? 'sin movimiento';
};

describe('aplicar y quitar el saldo a favor', () => {
  it('paga otro cargo con lo que sobró y al quitarlo todo vuelve a como estaba', async () => {
    const { cobro } = await cobroConSobrante('500.00', '800.00', '500.00');
    expect(await libreDe(cobro.id)).toBe('300.00');
    const otra = await e.facturar('200.00');
    const aplicar = `${RUTA}/cobros/${cobro.id}/aplicar`;
    const demas = await e.propietario.post(aplicar, { aplicaciones: [{ cargoId: otra.id, monto: '200.01' }] });
    expect(demas.cuerpo.error.codigo).toBe('aplicacion_excede_el_saldo');
    const respuesta = await e.propietario.post(aplicar, { aplicaciones: [{ cargoId: otra.id, monto: '200.00' }] });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await e.documento(otra.id)).toMatchObject({ saldo: '0.00' });
    expect(await libreDe(cobro.id)).toBe('100.00');

    const [aplicacion] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.aplicaciones_de_cobros where cobro_id = $1 and cargo_id = $2',
      [cobro.id, otra.id],
    );
    const quitar = `${RUTA}/aplicaciones-de-cobros/${aplicacion!.id}/quitar`;
    expect((await e.propietario.post(quitar, { motivo: 'Era de otra factura' })).estado).toBe(204);
    expect(await e.documento(otra.id)).toMatchObject({ saldo: '200.00' });
    expect(await libreDe(cobro.id)).toBe('300.00');
    expect(await rastro('cuentas-por-cobrar.aplicaciones', aplicacion!.id)).toEqual([{ accion: 'quitar' }]);
    const otraVez = await e.propietario.post(quitar, { motivo: 'Otra vez' });
    expect(otraVez.cuerpo.error.codigo).toBe('aplicacion_no_vigente');
  });

  it('no cruza entre documentos de la misma clase', async () => {
    const { cobro } = await cobroConSobrante('100.00', '150.00', '100.00');
    const otra = await e.facturar('100.00');
    const cruce = await e.propietario.post(`${RUTA}/cobros/${cobro.id}/cruzar`, {
      cargoId: otra.id,
      monto: '10.00',
      motivo: 'Prueba',
    });
    expect(cruce.cuerpo.error.codigo).toBe('cruce_innecesario');
  });
});

describe('devolver un saldo a favor con Bancos', () => {
  it('sale por una nota de débito, protege el cobro y el movimiento, y anularla devuelve el saldo', async () => {
    const { cobro } = await cobroConSobrante('100.00', '400.00', '100.00');
    const cuerpo = {
      clienteId: e.clienteId,
      motivo: 'Pagó de más',
      medio: 'nota_de_debito',
      cuentaBancariaId: e.cuentaBancariaId,
      recibidoPor: 'Distribuidora Quiroa',
      origenes: [{ cobroId: cobro.id, monto: '250.00' }],
    };
    const sinMedio = await e.propietario.post(`${RUTA}/devoluciones`, { ...cuerpo, medio: undefined });
    expect(sinMedio.cuerpo.error.codigo).toBe('medio_de_devolucion_invalido');
    const devolucion = await e.propietario.post(`${RUTA}/devoluciones`, cuerpo);
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    const { id, movimientoId } = devolucion.cuerpo;
    expect(devolucion.cuerpo).toMatchObject({ monto: '250.00', estado: 'vigente' });
    expect(await estadoDelMovimiento(movimientoId)).toBe('vigente');
    expect(await libreDe(cobro.id)).toBe('50.00');

    const anularCobro = await e.propietario.post(`${RUTA}/cobros/${cobro.id}/anular`, { motivo: 'No procede' });
    expect(anularCobro.cuerpo.error.codigo).toBe('cobro_con_devoluciones');
    const enBancos = await e.propietario.post(`/api/bancos/notas/${movimientoId}/anular`, {
      motivo: 'Desde Bancos',
      fecha: HOY,
    });
    expect(enBancos.cuerpo.error.codigo).toBe('movimiento_de_una_devolucion');

    const lista = await e.propietario.get(`${RUTA}/devoluciones?clienteId=${e.clienteId}`);
    expect(lista.cuerpo).toMatchObject({ total: 1 });
    const anulada = await e.propietario.post(`${RUTA}/devoluciones/${id}/anular`, { motivo: 'No se entregó' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.estado).toBe('anulado');
    expect(await libreDe(cobro.id)).toBe('300.00');
    expect(await rastro('cuentas-por-cobrar.devoluciones', id)).toEqual([{ accion: 'anular' }]);
  });

  it('ofrece las cuentas y chequeras de Bancos', async () => {
    const medios = await e.propietario.get(`${RUTA}/devoluciones/medios`);
    expect(medios.estado, JSON.stringify(medios.cuerpo)).toBe(200);
    expect(medios.cuerpo).toMatchObject({ bancosActivo: true });
    expect(medios.cuerpo.cuentas).toEqual([expect.objectContaining({ id: e.cuentaBancariaId })]);
  });
});

describe('diferencia menor', () => {
  it('se perdona al cobrar y se deshace al anular el cobro, con su movimiento de Bancos', async () => {
    const factura = await e.facturar('300.00');
    const cobro = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '299.50',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '299.50' }],
      diferenciasMenores: [{ cargoId: factura.id, monto: '0.50' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect(cobro.cuerpo.ajustes).toEqual([expect.objectContaining({ monto: '0.50' })]);
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '0.00' });
    const recibo = await e.propietario.get(`${RUTA}/cobros/${cobro.cuerpo.id}/recibo`);
    const { saldoAnterior, saldoNuevo } = recibo.cuerpo;
    expect(Number(saldoAnterior) - Number(saldoNuevo), 'el recibo baja también lo perdonado').toBeCloseTo(300, 2);

    const anulado = await e.propietario.post(`${RUTA}/cobros/${cobro.cuerpo.id}/anular`, { motivo: 'Mal digitado' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', saldoAFavor: '0.00' });
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '300.00' });
    expect(await estadoDelMovimiento(cobro.cuerpo.movimientoId)).not.toBe('vigente');
    expect(await rastro('cuentas-por-cobrar.cobros', cobro.cuerpo.id)).toContainEqual({ accion: 'anular' });
  });

  it('se registra y anula desde el documento, sin pasar del tope de la empresa', async () => {
    const factura = await e.facturar('300.00');
    const ajustar = (monto: string) =>
      e.propietario.post(`${RUTA}/ajustes`, { documentoId: factura.id, monto, motivo: 'Centavos' });
    expect((await ajustar('1.01')).cuerpo.error.codigo).toBe('diferencia_menor_sobre_el_tope');
    const ajuste = await ajustar('0.75');
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
    expect((await ajustar('0.50')).cuerpo.error.codigo).toBe('diferencia_menor_sobre_el_tope');
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '299.25' });
    const anular = `${RUTA}/ajustes/${ajuste.cuerpo.id}/anular`;
    expect((await e.propietario.post(anular, { motivo: 'No era' })).estado).toBe(204);
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '300.00' });
    const lista = await e.propietario.get(`${RUTA}/documentos/${factura.id}/ajustes`);
    expect(lista.cuerpo).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });
});

describe('permisos', () => {
  it('cada acción pide el suyo y ver no da derecho a mover', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Lectora',
      apellidos: 'De saldos',
      permisos: ['cuentas-por-cobrar.cobros.ver', 'cuentas-por-cobrar.documentos.ver'],
    });
    const id = crypto.randomUUID();
    const motivo = 'x';
    const rutas: Array<[string, Record<string, unknown>]> = [
      [`cobros/${id}/aplicar`, { aplicaciones: [{ cargoId: id, monto: '1.00' }] }],
      [`cobros/${id}/cruzar`, { cargoId: id, monto: '1.00', motivo }],
      [`cobros/${id}/anular`, { motivo }],
      [`aplicaciones-de-cobros/${id}/quitar`, { motivo }],
      ['devoluciones', { clienteId: id, motivo, origenes: [{ cobroId: id, monto: '1.00' }] }],
      [`devoluciones/${id}/anular`, { motivo }],
      ['ajustes', { documentoId: id, monto: '1.00', motivo }],
      [`ajustes/${id}/anular`, { motivo }],
    ];
    for (const [ruta, cuerpo] of rutas) {
      expect((await soloVer.post(`${RUTA}/${ruta}`, cuerpo)).estado, ruta).toBe(403);
    }
    expect((await soloVer.get(`${RUTA}/devoluciones`)).estado).toBe(200);
    expect((await soloVer.get(`${RUTA}/clientes/${e.clienteId}/saldo-a-favor`)).estado).toBe(200);
  });
});
