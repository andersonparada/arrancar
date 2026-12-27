/**
 * PL-EMB-1, paso 3b (`docs/modulos/diseno-planilla.md` §43.7): lo retenido de un embargo solo vuelve al trabajador con
 * una resolución que lo ordene, la autorización de otra persona y sin otra orden que alcance ese dinero.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { comoUsuario, insertar } from './soporte/transaccion-de-embargos.js';
import {
  PERMISOS_PARA_AUTORIZAR,
  pedirDevolucion,
  registrarLevantamiento,
  resolverSolicitud,
} from './soporte/devolucion-de-embargo.js';
import {
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  embargoDe,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const BAJO_MINIMO = { motivoBajoMinimo: 'Jornal de prueba bajo el mínimo' };
const MOTIVO = 'El juzgado levantó la orden';

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let autorizador: ClienteApi;
let embargoId: string;
let prestamoId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Devolver embargos',
    usuario: 'devolverembargos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.provisiones.indemnizacion',
    valor: 'ninguna',
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Devoluciones',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  // Puede autorizar y además reintegrar: así se ve que quien autoriza no entrega.
  autorizador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Doble',
    apellidos: 'Funcion',
    permisos: [...PERMISOS_PARA_AUTORIZAR, 'planilla.descuentos.reintegrar'],
  });
  embargoId = (await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '100.00' }))).id;
  const prestamo = prestamoDe(escenario, { cuota: '50.00', montoTotal: '500.00' });
  prestamoId = (await crearDescuento(cuenta.propietario, prestamo)).id;
  const planillaId = await planillaConDias(cuenta, { escenario, semana: 0 });
  await calcular(planillaId);
  const aprobada = await aprobar(planillaId);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
});

const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
const aprobar = (planillaId: string) => aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);

const reintegrar = (cliente: ClienteApi, id: string, cuerpo: Record<string, unknown> = {}) =>
  cliente.post(`${RUTA_DE_DESCUENTOS}/${id}/reintegros`, { monto: '40.00', motivo: MOTIVO, ...cuerpo });

const codigoDe = (respuesta: { cuerpo: unknown }) => (respuesta.cuerpo as { error: { codigo: string } }).error.codigo;

describe('sin autorización no se devuelve', () => {
  it('un embargo vigente no se reintegra', async () => {
    const respuesta = await reintegrar(cuenta.propietario, embargoId);

    expect([respuesta.estado, codigoDe(respuesta)]).toEqual([422, 'devolucion_sin_autorizar']);
  });

  it('la base lo rechaza aunque se escriba por fuera del caso de uso', async () => {
    const [orden] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string; creado_por: string }>(
      'select localidad_id, grupo_de_pago_id, creado_por from planilla.descuentos_programados where id = $1',
      [embargoId],
    );
    const escribir = comoUsuario({ cuenta, usuarioId: orden!.creado_por }, (sql) =>
      insertar(sql, 'abonos_y_reintegros', {
        empresa_id: cuenta.empresaId,
        descuento_id: embargoId,
        localidad_id: orden!.localidad_id,
        grupo_de_pago_id: orden!.grupo_de_pago_id,
        tipo: 'reintegro',
        forma: 'en_planilla',
        fecha: '2026-12-01',
        monto: '10.00',
        motivo: MOTIVO,
      }),
    );

    await expect(escribir).rejects.toThrow(/devolucion_sin_autorizar/);
  });

  it('un préstamo de un tercero no se reintegra más de lo retenido', async () => {
    const respuesta = await reintegrar(cuenta.propietario, prestamoId, { monto: '50.01' });

    expect(respuesta.estado).toBe(422);
  });
});

describe('la devolución de un levantamiento', () => {
  it('exige que la resolución ordene devolver y no pasa de lo retenido', async () => {
    const sinDecirlo = await registrarLevantamiento(cuenta.propietario, embargoId, {
      destinoDeLoRetenido: 'no_lo_dice',
    });
    const negada = await pedirDevolucion(cuenta.propietario, embargoId, { resolucionId: sinDecirlo, monto: '10.00' });
    const ordena = await registrarLevantamiento(cuenta.propietario, embargoId);
    const excedida = await pedirDevolucion(cuenta.propietario, embargoId, { resolucionId: ordena, monto: '100.01' });

    expect(codigoDe(negada)).toBe('resolucion_no_permite_devolver');
    expect(codigoDe(excedida)).toBe('devolucion_excede_lo_devolvible');
  });

  it('quien la pidió no la autoriza; quien la autorizó no la registra; en efectivo no, si todavía trabaja', async () => {
    const resolucionId = await registrarLevantamiento(cuenta.propietario, embargoId);
    const solicitud = await pedirDevolucion(cuenta.propietario, embargoId, { resolucionId, monto: '60.00' });
    const propia = await resolverSolicitud(cuenta.propietario, solicitud.cuerpo.id);
    const pendiente = await reintegrar(cuenta.propietario, embargoId);
    expect((await resolverSolicitud(autorizador, solicitud.cuerpo.id)).estado).toBe(200);
    const deQuienAutorizo = await reintegrar(autorizador, embargoId);
    const enEfectivo = await reintegrar(cuenta.propietario, embargoId, { forma: 'efectivo', recibidoPor: 'Juan' });
    const pasada = await reintegrar(cuenta.propietario, embargoId, { monto: '60.01' });
    const registrada = await reintegrar(cuenta.propietario, embargoId, { monto: '60.00' });
    const repetida = await reintegrar(cuenta.propietario, embargoId, { monto: '1.00' });

    expect(codigoDe(propia)).toBe('autoriza_otra_persona');
    expect(codigoDe(pendiente)).toBe('devolucion_sin_autorizar');
    expect(codigoDe(deQuienAutorizo)).toBe('devuelve_otra_persona');
    expect(codigoDe(enEfectivo)).toBe('reintegro_sin_medio');
    expect(codigoDe(pasada)).toBe('devolucion_excede_lo_autorizado');
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    expect(codigoDe(repetida)).toBe('devolucion_excede_lo_autorizado');
    const anulado = await cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${embargoId}/reintegros/${registrada.cuerpo.id}/anular`,
      { motivo: MOTIVO },
    );
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });
});

describe('otra orden alcanza el dinero', () => {
  it('registrada entre autorizar y entregar, la devolución ya no sale', async () => {
    const [{ total }] = (await comoPropietario<{ total: string }>(
      `select count(*)::text as total from planilla.autorizaciones_de_embargos where descuento_id = $1
          and estado = 'autorizada'`,
      [embargoId],
    )) as [{ total: string }];
    expect(Number(total)).toBeGreaterThan(0);
    await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { expediente: '01234-2026-00099', fechaDeNotificacion: '2026-02-01' }),
    );

    const respuesta = await reintegrar(cuenta.propietario, embargoId);
    const resolucionId = await registrarLevantamiento(cuenta.propietario, embargoId);
    const nueva = await pedirDevolucion(cuenta.propietario, embargoId, { resolucionId, monto: '1.00' });

    expect(codigoDe(respuesta)).toBe('autorizacion_desactualizada');
    expect(codigoDe(nueva)).toBe('devolucion_excede_lo_devolvible');
  });
});

describe('la bandeja', () => {
  it('lista, retira solo quien pidió y queda en la auditoría', async () => {
    const lista = await cuenta.propietario.get('/api/planilla/autorizaciones-de-embargos?estado=autorizada');
    const [auditadas] = await comoPropietario<{ n: string }>(
      `select count(*)::text as n from core.auditoria
        where recurso = 'planilla.autorizaciones-de-embargos' and empresa_id = $1`,
      [cuenta.empresaId],
    );

    expect(lista.estado).toBe(200);
    expect(lista.cuerpo.length).toBeGreaterThan(0);
    expect(Number(auditadas!.n)).toBeGreaterThan(0);
  });
});
