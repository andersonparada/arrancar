import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { novedades } from './novedades.tablas.js';

type Columnas<Nombre extends string> = Record<Nombre, AnyPgColumn>;

/** Una hija de la asistencia es de la misma persona, del mismo día y de la misma empresa. */
export const llaveALaAsistencia = <Asistencia extends Columnas<'id' | 'diaId' | 'trabajadorId' | 'empresaId'>>(
  nombre: string,
  t: Columnas<'asistenciaId' | 'diaId' | 'trabajadorId' | 'empresaId'>,
  asistencia: Asistencia,
) =>
  foreignKey({
    name: nombre,
    columns: [t.asistenciaId, t.diaId, t.trabajadorId, t.empresaId],
    foreignColumns: [asistencia.id, asistencia.diaId, asistencia.trabajadorId, asistencia.empresaId],
  });

export const llaveALaNovedad = (nombre: string, t: Columnas<'novedadId' | 'empresaId'>) =>
  foreignKey({
    name: nombre,
    columns: [t.novedadId, t.empresaId],
    foreignColumns: [novedades.id, novedades.empresaId],
  });
