import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { condicionesDeLasRelaciones, type FilaDeCondicion } from './condiciones-de-relaciones.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;

/** Las relaciones anteriores de la misma persona que siguen en la cadena de antigüedad de esta (§23.7.4), de la más antigua a la más reciente. */
function relacionesDeLaCadena(relacion: FilaDeRelacion, delTrabajador: FilaDeRelacion[]): FilaDeRelacion[] {
  return delTrabajador
    .filter((otra) => otra.trabajadorId === relacion.trabajadorId && otra.id !== relacion.id)
    .filter(
      (otra) => otra.fechaDeInicio < relacion.fechaDeInicio && (otra.fechaDeFin ?? '') >= relacion.antiguedadDesde,
    )
    .sort((a, b) => a.fechaDeInicio.localeCompare(b.fechaDeInicio));
}

/** Las condiciones de esas relaciones anteriores, por id de la relación que se liquida (miden los períodos ya cerrados). */
export async function condicionesDeLaCadena(relaciones: FilaDeRelacion[]): Promise<Map<string, FilaDeCondicion[]>> {
  const resultado = new Map<string, FilaDeCondicion[]>();
  if (relaciones.length === 0) return resultado;
  const delTrabajador = await transaccionEnCurso()
    .select()
    .from(relacionesLaborales)
    .where(
      inArray(
        relacionesLaborales.trabajadorId,
        relaciones.map(({ trabajadorId }) => trabajadorId),
      ),
    );
  const condiciones = await condicionesDeLasRelaciones(delTrabajador.map(({ id }) => id));
  for (const relacion of relaciones) {
    const cadena = relacionesDeLaCadena(relacion, delTrabajador);
    resultado.set(
      relacion.id,
      cadena.flatMap((otra) => condiciones.get(otra.id) ?? []),
    );
  }
  return resultado;
}
