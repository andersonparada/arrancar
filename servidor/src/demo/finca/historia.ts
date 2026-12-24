/** Lo que pasó en la finca desde que empezó a usar Arrancar, en orden de fecha. */
import { enOrdenDeFecha, type Hecho } from '../comunes.js';
import { hechosDeLaCuadrilla } from './cuadrilla.js';
import type { Finca } from './finca.js';
import { hechosDeGastos } from './gastos.js';
import { hechosDelMercado, impuestos } from './mercado.js';
import { hechosDeLasPlanillas } from './planillas.js';
import type { PlanDeLaFinca } from './plan.js';
import { hechosDeS1, ventaDeSilo } from './s1.js';
import { hechosDeLaTemporada } from './temporada.js';
import { cortesDe, ventaDeUnCorte, ventasDeMaiz, type VentaDeLaFinca } from './ventas-plan.js';

/** Todo lo vendido en la historia, hasta el día de la demo. */
export const ventasDeLaFinca = (plan: PlanDeLaFinca): VentaDeLaFinca[] =>
  [...cortesDe(plan).map(ventaDeUnCorte), ...ventasDeMaiz(plan), ventaDeSilo(plan)].filter(
    ({ fecha }) => fecha <= plan.dia,
  );

export const historiaDeLaFinca = (plan: PlanDeLaFinca): Hecho<Finca>[] =>
  enOrdenDeFecha([
    ...hechosDeLaTemporada(plan),
    ...hechosDeGastos(plan),
    ...hechosDeS1(plan),
    ...hechosDelMercado(plan),
    ...hechosDeLaCuadrilla(plan),
    ...hechosDeLasPlanillas(plan),
    ...impuestos(plan, ventasDeLaFinca(plan)),
  ]).filter(({ fecha }) => fecha <= plan.dia);
