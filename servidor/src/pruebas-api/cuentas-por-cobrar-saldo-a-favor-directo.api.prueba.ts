/**
 * CXC-4 con el cobro directo (§24.8-E y M): devolverlo y anularlo piden segunda persona, y lo devuelto de la mano ya no
 * queda por depositar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDelCobroDirecto } from '../modulos/cuentas-por-cobrar/dominio/cobros/controles-del-directo.js';
import { hashDeAnulacionDeCobro, hashDeDevolucionDirecta } from '../modulos/cuentas-por-cobrar/dominio/devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcsaldosdirectos');
});

describe('lo de un cobro directo pide segunda persona', () => {
  let cobroId: string;

  const usuarioId = async (usuario: string) =>
    (await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [usuario]))[0]!.id;

  /** La autorización la emite VCJ-3b; aquí se siembra como el dueño de la base. */
  async function autorizar(accion: string, hash: string, autorizador: string): Promise<string> {
    const solicita = await usuarioId(e.escenario.cuenta.usuario);
    const [caja] = await comoPropietario<{ id: string }>(
      "select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'",
      [e.escenario.cuenta.empresaId],
    );
    const [fila] = await comoPropietario<{ id: string }>(
      `insert into cuentas_por_cobrar.autorizaciones_de_caja
         (empresa_id, caja_id, accion, hash_de_operacion, solicitada_por, autorizada_por, autoaprobada, expira_en)
       values ($1, $2, $3, $4, $5, $6, $5::uuid = $6::uuid, now() + interval '2 minutes') returning id`,
      [e.escenario.cuenta.empresaId, caja!.id, accion, hash, solicita, autorizador],
    );
    return fila!.id;
  }

  it('devolverlo exige que autorice otra persona', async () => {
    const factura = await e.facturar('100.00');
    const directo = {
      forma: 'directo',
      medio: 'efectivo',
      monto: '150.00',
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    };
    const cobro = await cobrarSobreElTope(directo);
    cobroId = cobro;
    const origenes = [{ cobroId, abonoId: null, montoCentavos: 2000 }];
    const hash = hashDeDevolucionDirecta({ clienteId: e.clienteId, fecha: HOY, origenes });
    const cuerpo = {
      clienteId: e.clienteId,
      motivo: 'Devolver sobrante',
      medio: 'nota_de_debito',
      cuentaBancariaId: e.cuentaBancariaId,
      origenes: [{ cobroId, monto: '20.00' }],
    };
    const propia = await autorizar('devolver_saldo_directo', hash, await usuarioId(e.escenario.cuenta.usuario));
    const rechazada = await e.propietario.post(`${RUTA}/devoluciones`, { ...cuerpo, autorizacionId: propia });
    expect(rechazada.cuerpo.error.codigo).toBe('devolucion_directa_sin_segunda_persona');

    const otra = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Encargada',
      apellidos: 'De devolver',
      permisos: ['cuentas-por-cobrar.devoluciones.crear'],
    });
    const otraId = (await otra.get('/api/sesion')).cuerpo.usuario.id as string;
    const autorizacionId = await autorizar('devolver_saldo_directo', hash, otraId);
    const aceptada = await e.propietario.post(`${RUTA}/devoluciones`, { ...cuerpo, autorizacionId });
    expect(aceptada.estado, JSON.stringify(aceptada.cuerpo)).toBe(201);
    await e.propietario.post(`${RUTA}/devoluciones/${aceptada.cuerpo.id}/anular`, { motivo: 'Sigue la prueba' });
  });

  it('dice en qué caja se pide la autorización de lo que no pasa por una caja', async () => {
    const caja = await e.propietario.get(`${RUTA}/autorizaciones/caja`);
    const [directa] = await comoPropietario<{ id: string }>(
      "select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'",
      [e.escenario.cuenta.empresaId],
    );
    expect(caja.cuerpo).toEqual({ cajaId: directa!.id });
  });

  it('anularlo exige la autorización', async () => {
    const anular = `${RUTA}/cobros/${cobroId}/anular`;
    const sola = await e.propietario.post(anular, { motivo: 'Error' });
    expect(sola.cuerpo.error.codigo).toBe('anulacion_directa_sin_segunda_persona');
    const autorizacionId = await autorizar(
      'anular_cobro_directo',
      hashDeAnulacionDeCobro(cobroId),
      await usuarioId(e.escenario.cuenta.usuario),
    );
    const anulado = await e.propietario.post(anular, { motivo: 'Error', autorizacionId });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
  });

  it('lo devuelto de la mano ya no queda por depositar', async () => {
    const factura = await e.facturar('100.00');
    const id = await cobrarSobreElTope({
      forma: 'directo',
      medio: 'efectivo',
      monto: '130.00',
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    });
    await sembrarDevolucionEnEfectivo(id, '30.00');
    const pendientes = await e.propietario.get(`${RUTA}/depositos-de-efectivo/pendientes`);
    expect(pendientes.estado, JSON.stringify(pendientes.cuerpo)).toBe(200);
    expect(JSON.stringify(pendientes.cuerpo)).toContain('"100.00"');
    const deposito = await e.propietario.post(`${RUTA}/depositos-de-efectivo`, {
      cuentaBancariaId: e.cuentaBancariaId,
      cobroIds: [id],
      montoDepositado: '100.00',
    });
    expect(deposito.estado, JSON.stringify(deposito.cuerpo)).toBe(201);
    expect(deposito.cuerpo.recibos).toEqual([expect.objectContaining({ monto: '100.00' })]);
  });

  async function cobrarSobreElTope(cuerpo: Record<string, unknown>): Promise<string> {
    const montoCentavos = Number(cuerpo.monto) * 100;
    const hash = hashDelCobroDirecto({ clienteId: e.clienteId, montoCentavos, medio: 'efectivo', fecha: HOY });
    const yo = await usuarioId(e.escenario.cuenta.usuario);
    const autorizacionId = await autorizar('cobro_directo_sobre_tope', hash, yo);
    const cobro = await e.cobrar({ ...cuerpo, autorizacionId });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    return cobro.cuerpo.id as string;
  }

  /** Una devolución sin movimiento de Bancos (como la de una cuenta sin Bancos), sembrada como el dueño de la base. */
  async function sembrarDevolucionEnEfectivo(cobro: string, monto: string) {
    const devolucion = await e.propietario.post(`${RUTA}/devoluciones`, {
      clienteId: e.clienteId,
      motivo: 'En efectivo',
      medio: 'nota_de_debito',
      cuentaBancariaId: e.cuentaBancariaId,
      origenes: [{ cobroId: cobro, monto }],
      autorizacionId: await autorizacionDeOtra(cobro, monto),
    });
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    await comoPropietario('update cuentas_por_cobrar.devoluciones set movimiento_id = null where id = $1', [
      devolucion.cuerpo.id,
    ]);
  }

  async function autorizacionDeOtra(cobro: string, monto: string) {
    const origenes = [{ cobroId: cobro, abonoId: null, montoCentavos: Number(monto) * 100 }];
    const hash = hashDeDevolucionDirecta({ clienteId: e.clienteId, fecha: HOY, origenes });
    const [otra] = await comoPropietario<{ id: string }>(
      'select id from core.usuarios where id <> $1 order by creado_en desc limit 1',
      [await usuarioId(e.escenario.cuenta.usuario)],
    );
    return autorizar('devolver_saldo_directo', hash, otra!.id);
  }
});
