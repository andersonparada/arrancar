/**
 * CXC-3d: el efectivo cobrado directo nace pendiente de depósito y se liga al depositarlo (nota de Bancos por la orden
 * del mediador), con la diferencia explicada, sin que dos personas depositen el mismo recibo, con su anulación,
 * su rastro en la auditoría y el reporte de efectivo sin depositar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDelCobroDirecto } from '../modulos/cuentas-por-cobrar/dominio/cobros/controles-del-directo.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
const RUTA_DEPOSITOS = `${RUTA}/depositos-de-efectivo`;
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobrosdepefectivo');
});

/** La segunda persona que el tope en cero exige: se siembra como el dueño de la base (la emite VCJ-3b). */
async function autorizar(montoCentavos: number): Promise<string> {
  const empresaId = e.escenario.cuenta.empresaId;
  const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
    e.escenario.cuenta.usuario,
  ]);
  const [caja] = await comoPropietario<{ id: string }>(
    "select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'",
    [empresaId],
  );
  const hash = hashDelCobroDirecto({ clienteId: e.clienteId, montoCentavos, medio: 'efectivo', fecha: HOY });
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.autorizaciones_de_caja
       (empresa_id, caja_id, accion, hash_de_operacion, monto, solicitada_por, autorizada_por, autoaprobada, expira_en)
     values ($1, $2, 'cobro_directo_sobre_tope', $3, $4, $5, $5, true, now() + interval '2 minutes') returning id`,
    [empresaId, caja!.id, hash, (montoCentavos / 100).toFixed(2), usuario!.id],
  );
  return fila!.id;
}

/** Un cobro directo en efectivo (anticipo, sin cargos): queda pendiente de depositar. */
async function cobroDirecto(monto: string): Promise<string> {
  const autorizacionId = await autorizar(Math.round(Number(monto) * 100));
  const respuesta = await e.cobrar({
    forma: 'directo',
    medio: 'efectivo',
    monto,
    anticipo: { naturaleza: 'bien' },
    claseDelSaldoAFavor: 'cobro',
    autorizacionId,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  expect(respuesta.cuerpo.depositoDeEfectivoId).toBeNull();
  return respuesta.cuerpo.id as string;
}

const depositar = (cuerpo: Record<string, unknown>) =>
  e.propietario.post(RUTA_DEPOSITOS, { cuentaBancariaId: e.cuentaBancariaId, ...cuerpo });

describe('depositar el efectivo cobrado directo', () => {
  it('liga los recibos a la nota de Bancos, que suma al saldo, y los saca de los pendientes', async () => {
    const a = await cobroDirecto('100.00');
    const b = await cobroDirecto('50.50');
    const pendientes = await e.propietario.get(`${RUTA_DEPOSITOS}/pendientes`);
    expect(pendientes.estado, JSON.stringify(pendientes.cuerpo)).toBe(200);
    const ids = pendientes.cuerpo.recibos.map((r: { cobroId: string }) => r.cobroId);
    expect(ids).toEqual(expect.arrayContaining([a, b]));
    expect(pendientes.cuerpo.recibos[0]).toMatchObject({ dias: expect.any(Number), tramo: expect.any(String) });

    const saldoAntes = await saldoDe(e.propietario, e.cuentaBancariaId);
    const respuesta = await depositar({ cobroIds: [a, b], montoDepositado: '150.50', referencia: 'Boleta 4521' });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'vigente', totalDeRecibos: '150.50', diferencia: '0.00' });
    expect(respuesta.cuerpo.recibos).toHaveLength(2);
    expect(Number(await saldoDe(e.propietario, e.cuentaBancariaId)) - Number(saldoAntes)).toBeCloseTo(150.5, 2);

    const [nota] = await comoPropietario<{ modulo: string; documento: string }>(
      'select modulo_de_origen as modulo, documento_de_origen_id as documento from bancos.movimientos where id = $1',
      [respuesta.cuerpo.movimientoId],
    );
    expect(nota).toEqual({ modulo: 'cuentas-por-cobrar', documento: respuesta.cuerpo.id });
    const [concepto] = await comoPropietario<{ clave: string }>(
      `select c.clave_de_sistema as clave from bancos.movimientos m join bancos.conceptos c on c.id = m.concepto_id
       where m.id = $1`,
      [respuesta.cuerpo.movimientoId],
    );
    expect(concepto?.clave).toBe('deposito_de_efectivo_cobrado');
    const despues = await e.propietario.get(`${RUTA_DEPOSITOS}/pendientes`);
    expect(despues.cuerpo.recibos.map((r: { cobroId: string }) => r.cobroId)).not.toContain(a);
    expect((await e.propietario.get(`${RUTA}/cobros/${a}`)).cuerpo).toMatchObject({
      depositoDeEfectivoId: respuesta.cuerpo.id,
    });
    const [rastro] = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'cuentas-por-cobrar.depositos-de-efectivo' and registro_id = $1",
      [respuesta.cuerpo.id],
    );
    expect(rastro?.accion).toBe('crear');
  });

  it('exige explicar la diferencia con su motivo y la deja registrada', async () => {
    const a = await cobroDirecto('80.00');
    const sinMotivo = await depositar({ cobroIds: [a], montoDepositado: '75.00' });
    expect(sinMotivo.cuerpo.error.codigo).toBe('diferencia_de_deposito_sin_motivo');
    const conMotivo = await depositar({
      cobroIds: [a],
      montoDepositado: '75.00',
      motivoDeDiferencia: 'Faltante de caja',
    });
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(201);
    expect(conMotivo.cuerpo).toMatchObject({ diferencia: '-5.00', motivoDeDiferencia: 'Faltante de caja' });
  });

  it('no deposita dos veces el mismo recibo, ni siquiera si dos personas lo piden a la vez', async () => {
    const a = await cobroDirecto('60.00');
    const intentos = await Promise.all([
      depositar({ cobroIds: [a], montoDepositado: '60.00' }),
      depositar({ cobroIds: [a], montoDepositado: '60.00' }),
    ]);
    const estados = intentos.map((i) => i.estado).sort();
    expect(estados[0], JSON.stringify(intentos.map((i) => i.cuerpo))).toBe(201);
    expect(estados[1]).not.toBe(201);
    const [{ total }] = (await comoPropietario<{ total: string }>(
      "select count(*)::text as total from cuentas_por_cobrar.depositos_de_efectivo where estado = 'vigente' and id = (select deposito_de_efectivo_id from cuentas_por_cobrar.cobros where id = $1)",
      [a],
    )) as [{ total: string }];
    expect(total).toBe('1');
    const otra = await depositar({ cobroIds: [a], montoDepositado: '60.00' });
    expect(otra.cuerpo.error.codigo).toBe('recibo_no_depositable');
  });

  it('rechaza un recibo que no es efectivo directo, uno que no existe y una fecha futura', async () => {
    const factura = await e.facturar('100.00');
    const deBanco = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '100.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    });
    const ajeno = await depositar({ cobroIds: [deBanco.cuerpo.id], montoDepositado: '100.00' });
    expect(ajeno.cuerpo.error.codigo).toBe('recibo_no_depositable');
    const inexistente = await depositar({ cobroIds: [crypto.randomUUID()], montoDepositado: '10.00' });
    expect(inexistente.cuerpo.error.codigo).toBe('recibo_no_depositable');
    const a = await cobroDirecto('20.00');
    const futura = await depositar({ cobroIds: [a], montoDepositado: '20.00', fecha: '2099-01-01' });
    expect(futura.cuerpo.error.codigo).toBe('fecha_de_deposito_invalida');
  });

  it('el reporte «Cobrado sin caja ni banco» ya no cuenta como por depositar lo que se depositó', async () => {
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    const pendientes = await e.propietario.get(`${RUTA}/reportes/efectivo-sin-depositar`);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(reporte.cuerpo.valoresPorDepositar).toBe(pendientes.cuerpo.total);
  });
});

describe('anular un depósito de efectivo', () => {
  it('anula la nota en Bancos, devuelve los recibos a pendientes y deja rastro; la nota no se toca desde Bancos', async () => {
    const a = await cobroDirecto('33.00');
    const deposito = (await depositar({ cobroIds: [a], montoDepositado: '33.00' })).cuerpo;
    const saldoConDeposito = await saldoDe(e.propietario, e.cuentaBancariaId);

    await esperarLigaDeOrigen(e.propietario, deposito.movimientoId, { modulo: 'cuentas-por-cobrar' });
    const desdeBancos = await e.propietario.post(`/api/bancos/notas/${deposito.movimientoId}/anular`, {
      motivo: 'Por error',
    });
    expect(desdeBancos.estado, JSON.stringify(desdeBancos.cuerpo)).toBe(422);
    expect(desdeBancos.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_efectivo');

    const sinMotivo = await e.propietario.post(`${RUTA_DEPOSITOS}/${deposito.id}/anular`, { motivo: ' ' });
    expect(sinMotivo.estado).toBe(400);
    const anulado = await e.propietario.post(`${RUTA_DEPOSITOS}/${deposito.id}/anular`, {
      motivo: 'Boleta equivocada',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Boleta equivocada' });
    expect(Number(saldoConDeposito) - Number(await saldoDe(e.propietario, e.cuentaBancariaId))).toBeCloseTo(33, 2);

    expect((await e.propietario.get(`${RUTA}/cobros/${a}`)).cuerpo.depositoDeEfectivoId).toBeNull();
    const pendientes = await e.propietario.get(`${RUTA_DEPOSITOS}/pendientes`);
    expect(pendientes.cuerpo.recibos.map((r: { cobroId: string }) => r.cobroId)).toContain(a);
    const repetida = await e.propietario.post(`${RUTA_DEPOSITOS}/${deposito.id}/anular`, { motivo: 'Otra vez' });
    expect(repetida.cuerpo.error.codigo).toBe('deposito_ya_anulado');
    const acciones = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'cuentas-por-cobrar.depositos-de-efectivo' and registro_id = $1 order by creado_en",
      [deposito.id],
    );
    expect(acciones.map((fila) => fila.accion)).toEqual(['crear', 'anular']);
    expect((await depositar({ cobroIds: [a], montoDepositado: '33.00' })).estado).toBe(201);
  });
});

describe('el depósito anulado conserva sus recibos', () => {
  it('muestra qué recibos cubría y el corte a una fecha intermedia cuenta el efectivo como depositado', async () => {
    const a = await cobroDirecto('41.00');
    const deposito = (await depositar({ cobroIds: [a], montoDepositado: '41.00' })).cuerpo;
    const valoresAl = async () =>
      Number(
        (await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`)).cuerpo
          .valoresPorDepositar,
      );
    const conDeposito = await valoresAl();
    const anulado = await e.propietario.post(`${RUTA_DEPOSITOS}/${deposito.id}/anular`, {
      motivo: 'Boleta equivocada',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.cobroIds).toEqual([a]);
    expect(anulado.cuerpo.recibos).toHaveLength(1);
    const ficha = await e.propietario.get(`${RUTA_DEPOSITOS}/${deposito.id}`);
    expect(ficha.cuerpo.recibos.map((r: { cobroId: string }) => r.cobroId)).toEqual([a]);
    expect(await valoresAl()).toBeCloseTo(conDeposito + 41, 2);

    await comoPropietario(
      'update cuentas_por_cobrar.depositos_de_efectivo set fecha_de_anulacion = fecha_de_anulacion + 10 where id = $1',
      [deposito.id],
    );
    expect(await valoresAl()).toBeCloseTo(conDeposito, 2);
  });
});

describe('lista, ficha y permisos', () => {
  it('lista y muestra los depósitos; depositar y anular exigen sus permisos', async () => {
    const lista = await e.propietario.get(RUTA_DEPOSITOS);
    expect(lista.estado, JSON.stringify(lista.cuerpo)).toBe(200);
    expect(lista.cuerpo.total).toBeGreaterThan(0);
    const ficha = await e.propietario.get(`${RUTA_DEPOSITOS}/${lista.cuerpo.filas[0].id}`);
    expect(ficha.estado).toBe(200);
    expect((await e.propietario.get(`${RUTA_DEPOSITOS}/${crypto.randomUUID()}`)).estado).toBe(404);

    const lector = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'De depósitos',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });
    expect((await lector.get(RUTA_DEPOSITOS)).estado).toBe(200);
    expect((await lector.get(`${RUTA_DEPOSITOS}/pendientes`)).estado).toBe(403);
    const cuerpo = { cuentaBancariaId: e.cuentaBancariaId, cobroIds: [crypto.randomUUID()], montoDepositado: '1.00' };
    expect((await lector.post(RUTA_DEPOSITOS, cuerpo)).estado).toBe(403);
    expect((await lector.post(`${RUTA_DEPOSITOS}/${lista.cuerpo.filas[0].id}/anular`, { motivo: 'x' })).estado).toBe(
      403,
    );
  });
});
