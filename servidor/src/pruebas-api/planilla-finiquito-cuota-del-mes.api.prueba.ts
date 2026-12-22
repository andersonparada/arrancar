import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  FIN_UNO,
  MOTIVO,
  finiquitoCalculado,
  preparar,
  recibosDelFiniquito,
  retenidoDe,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe, recibosDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

/** PL-8f, undécima revisión: el tope del mes de una orden y lo que el finiquito retuvo de ella. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

const FUENTE = 'Acuerdo de prueba finiquito cuota del mes';
/** Las novedades de la semana del 9 de marzo se registran una vez: quedan aunque se borre su planilla. */
let conNovedades = false;
let planillas: string[] = [];
let descuentos: string[] = [];

beforeAll(async () => {
  contabilidad = await preparar(entorno, { nombre: 'Finiquito cuota', usuario: 'finiquitocuota', fuente: FUENTE });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

afterEach(async () => {
  const { propietario } = contabilidad.cuenta;
  for (const id of planillas) {
    const anulada = await propietario.post(`${RUTA_DE_PLANILLAS}/${id}/anular`, { motivo: 'Cierre de la prueba' });
    if (anulada.estado !== 200) await propietario.delete(`${RUTA_DE_PLANILLAS}/${id}`);
  }
  for (const id of descuentos) {
    await propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, { motivo: 'Cierre de la prueba' });
  }
  planillas = [];
  descuentos = [];
});

async function pension(cambios: Record<string, unknown>) {
  const { cuenta, escenario } = contabilidad;
  const creada = await crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, { clase: 'embargo_alimentos', forma: 'monto_mensual', cuota: '50.00', ...cambios }),
  );
  descuentos.push(creada.id);
  return creada;
}

async function finiquito(): Promise<string> {
  const id = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: FIN_UNO });
  planillas.unshift(id);
  return id;
}

const retenidoEnElFiniquito = async (planillaId: string, descuentoId: string): Promise<number> =>
  retenidoDe(await recibosDelFiniquito(contabilidad, planillaId), descuentoId)[0]!;

/** Crea y calcula la ordinaria de la semana del 9 de marzo, con cinco días de jornal. Devuelve su id. */
async function ordinariaCalculada(): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const { id } = await crearPlanillaDeLaSemana(cuenta, escenario, 1);
  planillas.unshift(id);
  if (!conNovedades) {
    const novedades = [9, 10, 11, 12, 13].map((dia) =>
      novedadDeDias(escenario, `2026-03-${String(dia).padStart(2, '0')}`),
    );
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/novedades`, { novedades });
    conNovedades = true;
  }
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  return id;
}

/** Lo que esa ordinaria, sin aprobar, retiene de la orden, en centavos. */
async function retenidoEnLaOrdinaria(descuentoId: string): Promise<number> {
  const [recibo] = await recibosDe(contabilidad.cuenta.propietario, await ordinariaCalculada());
  const linea = recibo!.lineas.find((l) => l.descuentoProgramadoId === descuentoId);
  return Math.round(Number(linea?.monto ?? 0) * 100);
}

async function finiquitoAprobadoYOrdinaria(cambios: Record<string, unknown>) {
  const orden = await pension(cambios);
  const id = await finiquito();
  const aprobado = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  const delFiniquito = await retenidoEnElFiniquito(id, orden.id);
  expect(delFiniquito).toBeGreaterThan(0);
  return { delFiniquito, enLaOrdinaria: await retenidoEnLaOrdinaria(orden.id) };
}

async function quienNoVe(permisoDeMas: string, nombres: string) {
  return crearUsuarioConPermisos(entorno, contabilidad.cuenta, {
    nombres,
    apellidos: 'Revisor',
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      permisoDeMas,
    ],
  });
}

describe('la cuota del mes entre el finiquito y la ordinaria', () => {
  it.each([
    ['monto_ordenado', { enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: '10000.00' }],
    ['hasta_el_limite', { enLaLiquidacion: 'hasta_el_limite' }],
  ])('con %s la ordinaria del mismo mes retiene su cuota completa', async (_medida, cambios) => {
    const { enLaOrdinaria } = await finiquitoAprobadoYOrdinaria(cambios);

    expect(enLaOrdinaria).toBe(5_000);
  });

  it('con «lo que falta del mes», lo que retuvo el finiquito baja la cuota de la ordinaria', async () => {
    const { delFiniquito, enLaOrdinaria } = await finiquitoAprobadoYOrdinaria({
      enLaLiquidacion: 'lo_que_falta_del_mes',
    });

    expect(enLaOrdinaria).toBe(5_000 - delFiniquito);
  });

  it('avisa la cuota ya cubierta y el faltante; sin embargos o sin montos, sin la cifra', async () => {
    const cubierta = await pension({ enLaLiquidacion: 'lo_que_falta_del_mes' });
    const ordinariaId = await ordinariaCalculada();
    const aprobada = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${ordinariaId}/aprobar`, MOTIVO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const conFaltante = await pension({
      enLaLiquidacion: 'monto_ordenado',
      montoEnLaLiquidacion: '5.00',
      expediente: '01234-2026-00009',
    });
    const id = await finiquito();

    const avisosPara = async (cliente: ContabilidadDePlanilla['aprobador']) =>
      (await recibosDe(cliente, id))[0]!.avisos.filter(({ codigo }) => codigo.startsWith('cuota_del_mes'));

    expect(await retenidoEnElFiniquito(id, cubierta.id)).toBe(0);
    expect(await avisosPara(contabilidad.cuenta.propietario)).toEqual([
      { codigo: 'cuota_del_mes_ya_cubierta', detalle: cubierta.id },
      { codigo: 'cuota_del_mes_con_faltante', detalle: conFaltante.id, monto: '50.00' },
    ]);
    const sinEmbargos = await quienNoVe('planilla.montos.ver', 'Catalina');
    expect(await avisosPara(sinEmbargos)).toEqual([
      { codigo: 'cuota_del_mes_ya_cubierta', detalle: null },
      { codigo: 'cuota_del_mes_con_faltante', detalle: null },
    ]);
    const sinMontos = await quienNoVe('planilla.embargos.ver', 'Bernardo');
    expect(await avisosPara(sinMontos)).toContainEqual({
      codigo: 'cuota_del_mes_con_faltante',
      detalle: conFaltante.id,
    });
  });
});
