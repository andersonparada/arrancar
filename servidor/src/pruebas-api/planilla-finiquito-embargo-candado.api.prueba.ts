import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { RUTA_DE_DESCUENTOS, embargoDe } from './planilla-descuentos.soporte.js';
import {
  limpiarEscenaDeAvisos,
  prepararEscenaDeAvisos,
  type EscenaDeAvisos,
} from './planilla-finiquito-embargo-avisos.soporte.js';
import { ordinariaAprobada } from './planilla-finiquito-embargo-ubicacion.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';

/**
 * PL-8f, décima revisión (2026-12-22): el candado del finiquito frente al embargo que empieza después de calcular, y los
 * casos de `finiquitos_ante_el_embargo` sin aviso o con la fecha de aprobación.
 */
const entorno = usarEntornoApi();
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca' };
const DIA = 86_400_000;

let escena: EscenaDeAvisos;
let aprobador: ClienteApi;

beforeAll(async () => {
  escena = await prepararEscenaDeAvisos(entorno);
  aprobador = await crearUsuarioConPermisos(entorno, escena.cuenta, {
    nombres: 'Candado',
    apellidos: 'Del candado',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
});

afterAll(limpiarEscenaDeAvisos);

/** El día de Guatemala hace `dias` días. */
const haceDias = (dias: number): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date(Date.now() - dias * DIA));

const orden = (trabajadorId: string, fecha: string, cambios: Record<string, unknown> = {}) =>
  embargoDe(escena.escenario, {
    trabajadorId,
    clase: 'embargo_alimentos',
    enLaLiquidacion: 'hasta_el_limite',
    fechaDeInicio: fecha,
    fechaDeNotificacion: fecha,
    ...cambios,
  });

async function registrar(cuerpo: Record<string, unknown>) {
  const respuesta = await escena.cuenta.propietario.post(RUTA_DE_DESCUENTOS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const advertencias: Array<{ codigo: string }> = respuesta.cuerpo.advertencias ?? [];
  return { id: respuesta.cuerpo.id as string, codigos: advertencias.map(({ codigo }) => codigo) };
}

/** El finiquito calculado de la persona, que sigue sin aprobar. */
async function finiquitoCalculado(): Promise<string> {
  const { propietario } = escena.cuenta;
  const trabajadorId = await escena.nuevoTrabajador();
  const fin = '2026-03-13';
  const terminada = await propietario.post(`/api/planilla/trabajadores/${trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: fin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  await ordinariaAprobada(entorno, escena, { semana: 1, trabajadorId });
  const creada = await propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escena.escenario.grupoDePagoId,
    desde: fin,
    hasta: fin,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
  const calculada = await propietario.post(`${ruta}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  pendientes.set(ruta, trabajadorId);
  return ruta;
}

const pendientes = new Map<string, string>();

describe('el candado del finiquito', () => {
  it('no deja aprobar con un embargo que empezó después de calcular, aunque nadie lo haya tocado', async () => {
    const ruta = await finiquitoCalculado();
    const { id } = await registrar(orden(pendientes.get(ruta)!, haceDias(1)));
    // Se calculó hace diez días y la orden se registró antes de ese cálculo.
    await comoPropietario("update planilla.planillas set calculada_en = now() - interval '10 days' where id = $1", [
      ruta.split('/').pop(),
    ]);
    await comoPropietario(
      "update planilla.descuentos_programados set actualizado_en = now() - interval '20 days' where id = $1",
      [id],
    );

    const rechazada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe(
      'descuentos_cambiados_despues_de_calcular',
    );

    expect((await escena.cuenta.propietario.post(`${ruta}/calcular`, {})).estado).toBe(200);
    const aprobada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });
});

describe('los casos del finiquito sin prueba anterior', () => {
  it('pagado, con inicio posterior al pago: se registra sin el aviso del pago', async () => {
    const embargo = await registrar(
      orden(escena.personas.pagada.id, '2026-05-10', { fechaDeNotificacion: '2026-04-15' }),
    );

    expect(embargo.codigos).toEqual(['embargo_notificado_antes_de_su_inicio']);
  });

  it('un recibo sin pago se fecha con su aprobación', async () => {
    const { id, fin } = escena.personas.porPagar;
    await comoPropietario(
      `update planilla.recibos set estado_de_pago = 'sin_pago'
        where trabajador_id = $1 and periodo_hasta = $2 and tipo_de_planilla = 'finiquito'`,
      [id, fin],
    );

    const embargo = await registrar(orden(id, '2026-04-10'));

    expect(embargo.codigos).toEqual(['embargo_anterior_al_pago_del_finiquito']);
  });

  it('por pagar y la orden no entra todavía: sin el aviso de anular', async () => {
    const embargo = await registrar(
      orden(escena.personas.porPagarConReingreso.id, '2099-01-01', { fechaDeNotificacion: '2026-04-10' }),
    );

    expect(embargo.codigos).toEqual(['embargo_notificado_antes_de_su_inicio', 'inicio_de_cobro_lejano']);
  });
});
