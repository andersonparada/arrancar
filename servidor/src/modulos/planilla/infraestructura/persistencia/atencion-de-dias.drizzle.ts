import { and, eq } from 'drizzle-orm';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-atencion.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { asistenciasGuardadas } from './asistencias-guardadas.drizzle.js';
import { asistenciasDelDia } from './dias-de-cuadrilla.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { revisionesDelDia } from './revisiones-y-borradores-del-dia.tablas.js';

export class AtencionDeDiasDrizzle implements puertos.AtencionDeDias {
  async diaDeLaRevision(revisionId: string): Promise<string | null> {
    const v = revisionesDelDia;
    const [fila] = await transaccionEnCurso()
      .select({ diaId: v.diaId })
      .from(v)
      .where(and(eq(v.id, revisionId), eq(v.vigente, true)));
    return fila?.diaId ?? null;
  }

  async diaDeLaAsistencia(asistenciaId: string): Promise<string | null> {
    const a = asistenciasDelDia;
    const [fila] = await transaccionEnCurso()
      .select({ diaId: a.diaId })
      .from(a)
      .where(and(eq(a.id, asistenciaId), eq(a.vigente, true)));
    return fila?.diaId ?? null;
  }

  async atender(revisionId: string, { usuarioId, ...atencion }: puertos.AtencionGuardada): Promise<void> {
    await transaccionEnCurso()
      .update(revisionesDelDia)
      .set({ ...atencion, estado: 'atendida', atendidaEn: new Date(), atendidaPor: usuarioId })
      .where(eq(revisionesDelDia.id, revisionId));
  }

  async asistencia(asistenciaId: string): Promise<puertos.AsistenciaPorCompletar> {
    const [asistencia] = await asistenciasGuardadas([asistenciaId]);
    return asistencia!;
  }

  async marcarSinTrabajo(asistenciaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(asistenciasDelDia)
      .set({ sinTrabajoAsignado: true })
      .where(eq(asistenciasDelDia.id, asistenciaId));
  }

  async novedadYaUsada(novedadId: string): Promise<boolean> {
    const v = revisionesDelDia;
    const filas = await transaccionEnCurso()
      .select({ id: v.id })
      .from(v)
      .where(and(eq(v.novedadId, novedadId), eq(v.vigente, true)))
      .limit(1);
    return filas.length > 0;
  }

  async lugarDelMinimo(trabajadorId: string, fecha: string): Promise<puertos.LugarDelMinimo | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        actividad: condiciones.actividad,
        departamento: localidades.departamentoCodigo,
        salarioBase: condiciones.salarioBase,
        unidadDelSalario: condiciones.unidadDelSalario,
      })
      .from(condiciones)
      .innerJoin(relacionesLaborales, conSuRelacion)
      .innerJoin(localidades, eq(localidades.id, condiciones.localidadId))
      .where(and(eq(relacionesLaborales.trabajadorId, trabajadorId), vigenteEnLaFecha(fecha)));
    return fila ?? null;
  }
}
