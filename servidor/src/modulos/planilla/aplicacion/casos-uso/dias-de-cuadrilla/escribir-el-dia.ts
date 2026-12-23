import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { filasDeLaPersona, filasDeTarjetas, type DatosDeLasFilas } from './filas-del-dia.js';

/** Las asistencias van primero (las novedades las señalan) y los renglones después: una inserción por tabla. */
export async function escribirElDia(
  { dias, novedades }: DependenciasDeDias,
  planes: PlanDeLaPersona[],
  datos: DatosDeLasFilas,
): Promise<void> {
  const tarjetas = filasDeTarjetas(datos);
  const filas = planes.map((plan) => filasDeLaPersona(plan, tarjetas, datos));
  await dias.agregarAsistencias(filas.map(({ asistencia }) => asistencia));
  await dias.agregarTarjetas(tarjetas);
  await novedades.agregarVarias(filas.flatMap((f) => f.novedades));
  await dias.agregarRenglones(filas.flatMap((f) => f.renglones));
  await dias.agregarRevisiones(filas.flatMap((f) => f.revisiones));
}
