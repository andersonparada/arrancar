import type { FilaDeTarjeta } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import type { FilasDeLaPersona } from './filas-del-dia.js';

/** Las asistencias van primero (las novedades las señalan) y los renglones después: una inserción por tabla. */
export async function escribirElDia(
  { dias, novedades }: Pick<DependenciasDeDias, 'dias' | 'novedades'>,
  { tarjetas, filas }: { tarjetas: FilaDeTarjeta[]; filas: FilasDeLaPersona[] },
): Promise<void> {
  await dias.agregarAsistencias(filas.map(({ asistencia }) => asistencia));
  await dias.agregarTarjetas(tarjetas);
  await novedades.agregarVarias(filas.flatMap((f) => f.novedades));
  await dias.agregarRenglones(filas.flatMap((f) => f.renglones));
  await dias.agregarRevisiones(filas.flatMap((f) => f.revisiones));
}
