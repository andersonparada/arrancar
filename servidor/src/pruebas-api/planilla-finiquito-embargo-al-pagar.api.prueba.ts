import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearAutorizador, terminarConAutorizacion } from './soporte/devolucion-de-embargo.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { RUTA_DE_DESCUENTOS, embargoDe } from './planilla-descuentos.soporte.js';
import {
  limpiarEscenaDeAvisos,
  prepararEscenaDeAvisos,
  type EscenaDeAvisos,
} from './planilla-finiquito-embargo-avisos.soporte.js';
import { RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

/** PL-8b: el finiquito no se paga con un embargo que no consideró o que cambió lo que se retiene. */
const entorno = usarEntornoApi();
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca' };
const CODIGO = 'finiquito_con_embargo_sin_considerar';

let escena: EscenaDeAvisos;
let aprobador: ClienteApi;

beforeAll(async () => {
  escena = await prepararEscenaDeAvisos(entorno);
  aprobador = await crearUsuarioConPermisos(entorno, escena.cuenta, {
    nombres: 'Pago',
    apellidos: 'Con embargo',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.planillas.anular',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  await prepararPersonas();
});

afterAll(limpiarEscenaDeAvisos);

const orden = (trabajadorId: string, cambios: Record<string, unknown> = {}) =>
  embargoDe(escena.escenario, {
    trabajadorId,
    clase: 'embargo_alimentos',
    enLaLiquidacion: 'hasta_el_limite',
    fechaDeInicio: '2026-03-02',
    fechaDeNotificacion: '2026-03-02',
    ...cambios,
  });

async function registrar(cuerpo: Record<string, unknown>): Promise<string> {
  const respuesta = await escena.cuenta.propietario.post(RUTA_DE_DESCUENTOS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Una persona que termina cada día de la segunda semana: cada una tiene así su propio finiquito. */
const FINES = { anulada: '2026-03-09', retocada: '2026-03-10', levantada: '2026-03-11' } as const;
const personas = {} as Record<keyof typeof FINES, string>;

/** Las termina y aprueba la ordinaria de esa semana, sin la que no se liquidan. */
async function prepararPersonas(): Promise<void> {
  const { propietario } = escena.cuenta;
  for (const [nombre, fin] of Object.entries(FINES) as [keyof typeof FINES, string][]) {
    personas[nombre] = await escena.nuevoTrabajador();
    const respuesta = await propietario.post(`/api/planilla/trabajadores/${personas[nombre]}/terminar`, {
      confirmoSinInamovilidad: true,
      fechaDeFin: fin,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  }
  const planilla = await crearPlanillaDeLaSemana(escena.cuenta, escena.escenario, 1);
  const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
  const novedades = Object.values(personas).map((trabajadorId) =>
    novedadDeDias({ ...escena.escenario, trabajadorId }, '2026-03-09'),
  );
  expect((await propietario.post(`${ruta}/novedades`, { novedades })).estado).toBe(201);
  expect((await propietario.post(`${ruta}/calcular`, {})).estado).toBe(200);
  const aprobada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

/** Crea, calcula y aprueba el finiquito de quien terminó ese día y devuelve su ruta. */
async function finiquitoAprobado(fin: string): Promise<string> {
  const { propietario } = escena.cuenta;
  const creada = await propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escena.escenario.grupoDePagoId,
    desde: fin,
    hasta: fin,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const ruta = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
  expect((await propietario.post(`${ruta}/calcular`, {})).estado).toBe(200);
  const aprobada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return ruta;
}

async function pagar(ruta: string, trabajadorId: string) {
  const recibos = (await escena.cuenta.propietario.get(`${ruta}/recibos`)).cuerpo as Array<{
    id: string;
    trabajadorId: string;
  }>;
  const recibo = recibos.find((r) => r.trabajadorId === trabajadorId)!;
  return escena.cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    claveDeIdempotencia: randomUUID(),
    recibos: [{ reciboId: recibo.id, constancia: 'huella' }],
    pagador: 'Encargada de la finca',
  });
}

describe('la orden que llega o cambia después de aprobar', () => {
  it('detiene el pago; anular y volver a calcular lo libera', async () => {
    const trabajadorId = personas.anulada;
    const ruta = await finiquitoAprobado(FINES.anulada);
    await registrar(orden(trabajadorId));

    const rechazado = await pagar(ruta, trabajadorId);
    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe(CODIGO);
    expect(rechazado.cuerpo.error.mensaje).toContain('No pague');

    const anulada = await aprobador.post(`${ruta}/anular`, { motivo: 'Llegó un embargo del juzgado' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const otra = await finiquitoAprobado(FINES.anulada);
    const pagado = await pagar(otra, trabajadorId);
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
  });

  it('una orden que no alcanza la liquidación no detiene el pago; corregirla para que alcance, sí', async () => {
    const { porPagar, porPagarConReingreso } = escena.personas;
    await registrar(orden(porPagarConReingreso.id, { enLaLiquidacion: 'no_alcanza' }));
    const id = await registrar(orden(porPagar.id, { enLaLiquidacion: 'no_alcanza' }));
    const rutaDe = async (trabajadorId: string, fin: string) => {
      const [fila] = await comoPropietario<{ planilla_id: string }>(
        'select planilla_id from planilla.recibos where trabajador_id = $1 and periodo_hasta = $2 and vigente',
        [trabajadorId, fin],
      );
      return `${RUTA_DE_PLANILLAS}/${fila!.planilla_id}`;
    };

    const pagado = await pagar(
      await rutaDe(porPagarConReingreso.id, porPagarConReingreso.fin),
      porPagarConReingreso.id,
    );
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);

    const corregida = await escena.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${id}`, orden(porPagar.id));
    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
    const rechazado = await pagar(await rutaDe(porPagar.id, porPagar.fin), porPagar.id);
    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe(CODIGO);
  });
});

describe('la orden que el finiquito sí consideró', () => {
  async function conEmbargo(quien: 'retocada' | 'levantada') {
    const trabajadorId = personas[quien];
    const id = await registrar(orden(trabajadorId));
    return { trabajadorId, id, ruta: await finiquitoAprobado(FINES[quien]) };
  }

  const cambiar = (id: string, columna: 'juzgado' | 'cuota', valor: string) =>
    comoPropietario(`update planilla.descuentos_programados set ${columna} = $2 where id = $1`, [id, valor]);

  it('no se paga si cambia la cuota; con la cuota de antes, el cambio de juzgado no lo detiene', async () => {
    const { trabajadorId, id, ruta } = await conEmbargo('retocada');
    await cambiar(id, 'cuota', '150.00');

    const rechazado = await pagar(ruta, trabajadorId);
    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe(CODIGO);

    await cambiar(id, 'cuota', '100.00');
    await cambiar(id, 'juzgado', 'Juzgado Segundo de Familia');
    const pagado = await pagar(ruta, trabajadorId);
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
  });

  it('no se paga si el juzgado levantó el embargo después de aprobar', async () => {
    const { trabajadorId, id, ruta } = await conEmbargo('levantada');
    const autoriza = await crearAutorizador(entorno, escena.cuenta, 'Levantamiento');
    await terminarConAutorizacion({ solicita: escena.cuenta.propietario, autoriza }, id);

    const rechazado = await pagar(ruta, trabajadorId);

    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe(CODIGO);
  });
});
