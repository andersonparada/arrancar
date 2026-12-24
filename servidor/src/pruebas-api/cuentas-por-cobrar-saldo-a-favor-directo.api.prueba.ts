/**
 * CXC-4 con el cobro directo (§24.8-E y M): devolverlo y anularlo piden segunda persona; lo devuelto en efectivo ya no
 * queda por depositar y sale en el reporte «Cobrado sin caja ni banco».
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDelCobroDirecto } from '../modulos/cuentas-por-cobrar/dominio/cobros/controles-del-directo.js';
import { hashDeAnulacionDeCobro, hashDeDevolucion } from '../modulos/cuentas-por-cobrar/dominio/devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let encargadaId: string;
/** Puede devolver y no tiene ninguna caja asignada. */
let encargada: ClienteApi;
let lector: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcsaldosdirectos');
  const nuevo = (nombres: string, apellidos: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.escenario.cuenta, { nombres, apellidos, permisos });
  const otra = await nuevo('Encargada', 'De devolver', ['cuentas-por-cobrar.devoluciones.crear']);
  encargada = otra;
  encargadaId = (await otra.get('/api/sesion')).cuerpo.usuario.id as string;
  lector = await nuevo('Lectora', 'De reportes', ['cuentas-por-cobrar.reportes-de-cartera.ver']);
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
    const hash = huella('nota_de_debito', {
      origenes,
      motivo: 'Devolver sobrante',
      recibidoPor: 'Distribuidora Quiroa',
    });
    const cuerpo = {
      clienteId: e.clienteId,
      motivo: 'Devolver sobrante',
      medio: 'nota_de_debito',
      cuentaBancariaId: e.cuentaBancariaId,
      recibidoPor: 'Distribuidora Quiroa',
      origenes: [{ cobroId, monto: '20.00' }],
    };
    const propia = await autorizar('devolver_saldo_directo', hash, await usuarioId(e.escenario.cuenta.usuario));
    const rechazada = await e.propietario.post(`${RUTA}/devoluciones`, { ...cuerpo, autorizacionId: propia });
    expect(rechazada.cuerpo.error.codigo).toBe('devolucion_directa_sin_segunda_persona');

    const autorizacionId = await autorizar('devolver_saldo_directo', hash, encargadaId);
    const aceptada = await e.propietario.post(`${RUTA}/devoluciones`, { ...cuerpo, autorizacionId });
    expect(aceptada.estado, JSON.stringify(aceptada.cuerpo)).toBe(201);
    await e.propietario.post(`${RUTA}/devoluciones/${aceptada.cuerpo.id}/anular`, { motivo: 'Sigue la prueba' });
  });

  it('quien cobró no puede autorizar la devolución que pide otra persona', async () => {
    const caja = await encargada.get(`${RUTA}/autorizaciones/caja`);

    const respuesta = await encargada.post(`${RUTA}/autorizaciones`, {
      cajaId: caja.cuerpo.cajaId,
      accion: 'devolver_saldo_directo',
      usuario: e.escenario.cuenta.usuario,
      contrasena: CONTRASENA_DE_PRUEBA,
      devolucion: {
        clienteId: e.clienteId,
        motivo: 'Sobrante',
        medio: 'efectivo',
        recibidoPor: 'Juan Quiroa',
        origenes: [{ cobroId, monto: '10.00' }],
      },
    });

    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_cobro_el_dinero');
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

  it('devuelve en efectivo lo directo con Bancos activo, y ya no queda por depositar', async () => {
    const factura = await e.facturar('100.00');
    const id = await cobrarSobreElTope({
      forma: 'directo',
      medio: 'efectivo',
      monto: '130.00',
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    });
    const antes = await reporte();
    const deTransferencia = await autorizacionDeOtra(id, '30.00', 'nota_de_debito');
    const devolver = (autorizacionId: string) => devolverEnEfectivo(id, '30.00', autorizacionId);
    expect((await devolver(deTransferencia)).cuerpo.error.codigo).toBe('devolucion_directa_sin_segunda_persona');
    const devolucion = await devolver(await autorizacionDeOtra(id, '30.00', 'efectivo'));
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    expect(devolucion.cuerpo).toMatchObject({ medio: 'efectivo', movimientoId: null, recibidoPor: 'Juan Quiroa' });

    const despues = await reporte();
    expect(Number(despues.valoresPorDepositar)).toBeCloseTo(Number(antes.valoresPorDepositar) - 30, 2);
    expect(despues.cuadre).toMatchObject({ valoresPorDepositar: despues.valoresPorDepositar, depositado: '0.00' });
    expect(despues.devoluciones).toContainEqual(
      expect.objectContaining({
        devolucionId: devolucion.cuerpo.id,
        monto: '30.00',
        medio: 'efectivo',
        fecha: HOY,
        anulada: false,
        autorizadoPor: 'Encargada De devolver',
      }),
    );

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

    const anular = `${RUTA}/devoluciones/${devolucion.cuerpo.id}/anular`;
    const bloqueada = await e.propietario.post(anular, { motivo: 'Error' });
    expect(bloqueada.cuerpo.error.codigo).toBe('devolucion_de_recibo_depositado');
    await e.propietario.post(`${RUTA}/depositos-de-efectivo/${deposito.cuerpo.id}/anular`, { motivo: 'Error' });
    const anulada = await e.propietario.post(anular, { motivo: 'Error' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const final = await reporte();
    expect(final.valoresPorDepositar).toBe(antes.valoresPorDepositar);
    expect(final.devoluciones).toContainEqual(
      expect.objectContaining({ devolucionId: devolucion.cuerpo.id, anulada: true, fechaDeAnulacion: HOY }),
    );
  });

  it('con la caja encendida no se saca efectivo de ella todavía', async () => {
    const factura = await e.facturar('100.00');
    const cobro = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '150.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    });
    const encender = (caja: boolean) =>
      comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set caja = $2 where empresa_id = $1', [
        e.escenario.cuenta.empresaId,
        caja,
      ]);
    await encender(true);
    const rechazada = await devolverEnEfectivo(cobro.cuerpo.id, '10.00');
    await encender(false);
    expect(rechazada.cuerpo.error.codigo).toBe('devolucion_en_efectivo_requiere_turno');
  });

  /** La huella que calcula el servidor; con nota de débito entran el beneficiario y la cuenta. */
  function huella(
    medio: 'efectivo' | 'nota_de_debito',
    firmado: {
      origenes: { cobroId: string; abonoId: null; montoCentavos: number }[];
      motivo: string;
      recibidoPor: string;
    },
  ): string {
    const porBancos = medio === 'nota_de_debito';
    return hashDeDevolucion({
      ...{ clienteId: e.clienteId, fecha: HOY, medio, ...firmado },
      beneficiario: porBancos ? 'Distribuidora Quiroa' : null,
      cuentaBancariaId: porBancos ? e.cuentaBancariaId : null,
    });
  }

  const devolverEnEfectivo = (cobro: string, monto: string, autorizacionId?: string) =>
    e.propietario.post(`${RUTA}/devoluciones`, {
      clienteId: e.clienteId,
      motivo: 'Sobrante',
      medio: 'efectivo',
      recibidoPor: 'Juan Quiroa',
      origenes: [{ cobroId: cobro, monto }],
      autorizacionId,
    });

  /** Como lo lee quien solo tiene el permiso del reporte: sin ver ninguna caja. */
  async function reporte() {
    const respuesta = await lector.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    return respuesta.cuerpo;
  }

  async function cobrarSobreElTope(cuerpo: Record<string, unknown>): Promise<string> {
    const montoCentavos = Number(cuerpo.monto) * 100;
    const aplicaciones = (cuerpo.aplicaciones ?? []) as Array<{ cargoId: string; monto: string }>;
    const documentos = aplicaciones.map(({ cargoId, monto }) => ({ cargoId, montoCentavos: Number(monto) * 100 }));
    const hash = hashDelCobroDirecto({
      ...{ clienteId: e.clienteId, montoCentavos, medio: 'efectivo', fecha: HOY },
      documentos,
    });
    const yo = await usuarioId(e.escenario.cuenta.usuario);
    const autorizacionId = await autorizar('cobro_directo_sobre_tope', hash, yo);
    const cobro = await e.cobrar({ ...cuerpo, autorizacionId });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    return cobro.cuerpo.id as string;
  }

  async function autorizacionDeOtra(cobro: string, monto: string, medio: 'efectivo' | 'nota_de_debito') {
    const origenes = [{ cobroId: cobro, abonoId: null, montoCentavos: Number(monto) * 100 }];
    const hash = huella(medio, { origenes, motivo: 'Sobrante', recibidoPor: 'Juan Quiroa' });
    return autorizar('devolver_saldo_directo', hash, encargadaId);
  }
});
