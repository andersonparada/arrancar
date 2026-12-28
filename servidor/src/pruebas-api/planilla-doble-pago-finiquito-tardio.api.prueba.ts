import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias, semana } from './planilla-planillas.soporte.js';
import {
  FIN_UNO,
  finiquitoCalculado,
  ordinaria,
  prepararCifra,
  recibosDelFiniquito,
  reingresar,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import {
  PERIODO,
  anular,
  aprobar,
  calcular,
  pagoDeBono,
  preparar,
} from './planilla-doble-pago-de-prestaciones.soporte.js';

/**
 * PL-20b, el orden inverso: primero el pago a mano desde la relación nueva y después el finiquito tardío de la anterior.
 * Lo que paga una relación que empezó cuando el período ya había cerrado cuenta para la más reciente de las que lo tocan.
 */
const entorno = usarEntornoApi();

/** Las semanas del 6 de julio, del 30 de noviembre y del 7 de diciembre de 2026. */
const [JULIO, ULTIMA_DE_NOVIEMBRE, DICIEMBRE] = [18, 39, 40];

interface Pago {
  semanaDelPago: number;
  periodo: string;
  concepto?: 'AGUINALDO' | 'BONO_14';
  monto?: string;
}

/** La ordinaria de la semana con un pago (10.00 si no se dice) a mano de la relación vigente; la aprueba y devuelve su id. */
async function pagarAMano(contabilidad: ContabilidadDePlanilla, datos: Pago): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, datos.semanaDelPago);
  const lista = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as { id: string; codigo: string }[];
  const pago = await pagoDeBono(contabilidad, {
    monto: datos.monto ?? '10.00',
    fecha: semana(datos.semanaDelPago).desde,
  });
  const registrada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: [
      {
        ...pago,
        conceptoId: lista.find(({ codigo }) => codigo === (datos.concepto ?? 'BONO_14'))!.id,
        periodoDePrestacion: datos.periodo,
      },
    ],
  });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  await calcular(contabilidad, planilla.id);
  const aprobada = await aprobar(contabilidad, planilla.id);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planilla.id;
}

/** Lo que cada recibo del finiquito, en el orden de su relación, resta como ya pagado del período. */
async function yaPagadoPorRecibo(
  contabilidad: ContabilidadDePlanilla,
  finiquito: string,
  buscado: { prestacion: string; periodo: string },
): Promise<(string | undefined)[]> {
  const recibos = await recibosDelFiniquito(contabilidad, finiquito);
  const computos = (
    await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`)
  ).cuerpo as { reciboId: string; prestacion: string; periodoDePrestacion: string; yaPagado: string }[];
  const delPeriodo = computos.filter(
    (c) => c.prestacion === buscado.prestacion && c.periodoDePrestacion === buscado.periodo,
  );
  return recibos.map((recibo) => delPeriodo.find((c) => c.reciboId === recibo.id)?.yaPagado);
}

/** La ordinaria aprobada de la semana que empieza el día en que termina la relación, solo con ese día. */
async function ordinariaDeUnDia(contabilidad: ContabilidadDePlanilla, dia: string): Promise<void> {
  const { cuenta, escenario } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, ULTIMA_DE_NOVIEMBRE);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: [novedadDeDias(escenario, dia)],
  });
  await calcular(contabilidad, planilla.id);
  const aprobada = await aprobar(contabilidad, planilla.id);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

/** Terminó sin finiquito y volvió, sin conservar antigüedad, cuando el período ya había cerrado. */
async function regresada(datos: { nombre: string; usuario: string; fin: string; regreso: number }) {
  await prepararCifra(entorno, `Acuerdo de prueba ${datos.usuario}`);
  const contabilidad = await prepararContabilidadDePlanilla(entorno, datos);
  await ordinariaDeUnDia(contabilidad, datos.fin);
  await terminar(contabilidad, datos.fin);
  await reingresar(contabilidad, { desde: semana(datos.regreso).desde });
  return contabilidad;
}

describe('aguinaldo pagado a mano en diciembre y finiquito calculado después', () => {
  it('el finiquito de la relación que terminó el 30 de noviembre lo resta', async () => {
    const contabilidad = await regresada({
      nombre: 'Diciembre',
      usuario: 'aguinaldotardio',
      fin: '2026-11-30',
      regreso: DICIEMBRE,
    });
    // Con un solo día trabajado corresponden Q4.17 de aguinaldo.
    const pago: Pago = { semanaDelPago: DICIEMBRE, periodo: '2025-12-01', concepto: 'AGUINALDO', monto: '2.00' };
    await pagarAMano(contabilidad, pago);
    const finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-11-30', hasta: '2026-11-30' });
    const restado = await yaPagadoPorRecibo(contabilidad, finiquito, {
      prestacion: 'aguinaldo',
      periodo: '2025-12-01',
    });
    expect(restado).toEqual(['2.00']);
  });
});

describe('Bono 14: finiquito calculado antes del pago a mano', () => {
  let contabilidad: ContabilidadDePlanilla;
  let finiquito: string;
  let pago: string;

  beforeAll(async () => {
    await prepararCifra(entorno, 'Acuerdo de prueba bono antes');
    contabilidad = await prepararContabilidadDePlanilla(entorno, { nombre: 'Antes', usuario: 'bonoantes' });
    await ordinaria(contabilidad, 0);
    await terminar(contabilidad, FIN_UNO);
    finiquito = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: FIN_UNO });
    await reingresar(contabilidad, { desde: semana(JULIO).desde });
    pago = await pagarAMano(contabilidad, { semanaDelPago: JULIO, periodo: PERIODO });
  });

  it('aprobar el finiquito pide volver a calcularlo, y entonces lo resta', async () => {
    const vieja = await aprobar(contabilidad, finiquito);
    expect(vieja.estado, JSON.stringify(vieja.cuerpo)).toBe(422);
    expect(vieja.cuerpo.error.codigo).toBe('prestacion_por_recalcular');
    await calcular(contabilidad, finiquito);
    const restado = await yaPagadoPorRecibo(contabilidad, finiquito, { prestacion: 'bono_14', periodo: PERIODO });
    expect(restado).toEqual(['10.00']);
    expect((await aprobar(contabilidad, finiquito)).estado).toBe(200);
  });

  it('ya no deja anular el pago que el finiquito restó', async () => {
    const respuesta = await anular(contabilidad, pago);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('pago_ya_restado_por_otra_planilla');
  });
});

describe('dos relaciones que tocan el período y una tercera posterior', () => {
  it('lo de la segunda no baja el finiquito de la primera, y lo posterior solo baja el de la segunda', async () => {
    const contabilidad = await preparar(entorno, {
      nombre: 'Tres',
      usuario: 'bonotres',
      fuente: 'Acuerdo de prueba bono tres',
    });
    await ordinaria(contabilidad, 1);
    await pagarAMano(contabilidad, { semanaDelPago: 2, periodo: PERIODO });
    await terminar(contabilidad, '2026-03-20');
    await reingresar(contabilidad, { desde: semana(JULIO).desde });
    await pagarAMano(contabilidad, { semanaDelPago: JULIO, periodo: PERIODO });
    const finiquito = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: '2026-03-20' });
    const restado = await yaPagadoPorRecibo(contabilidad, finiquito, { prestacion: 'bono_14', periodo: PERIODO });
    expect(restado).toEqual(['0.00', '20.00']);
  });
});
