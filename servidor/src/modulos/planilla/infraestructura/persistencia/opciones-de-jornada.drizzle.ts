import { asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';

/** Lo justo para anotar una jornada, sin pedir el permiso del catálogo y sin tarifas. */
export async function opcionesDeJornada() {
  const abiertas = await transaccionEnCurso()
    .select({
      id: cuadrillas.id,
      nombre: cuadrillas.nombre,
      clase: cuadrillas.clase,
      localidadId: cuadrillas.localidadId,
      unidad: cuadrillas.unidad,
      vigenteDesde: cuadrillas.vigenteDesde,
      vigenteHasta: cuadrillas.vigenteHasta,
      ultimaJornada: sql<string | null>`(select max(j.fecha)::text from ${jornadasDeCuadrilla} j
        where j.cuadrilla_id = ${cuadrillas}.id and j.estado = 'vigente')`,
    })
    .from(cuadrillas)
    .where(eq(cuadrillas.estado, 'abierta'))
    .orderBy(asc(cuadrillas.nombre));
  const visibles = await transaccionEnCurso()
    .select({ id: localidades.id, nombre: localidades.nombre })
    .from(localidades)
    .where(eq(localidades.activo, true))
    .orderBy(asc(localidades.nombre));
  return { cuadrillas: abiertas, localidades: visibles };
}
