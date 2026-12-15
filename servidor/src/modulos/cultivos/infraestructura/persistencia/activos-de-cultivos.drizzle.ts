import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import type {
  ActivosDeCultivos,
  CampanaAbierta,
  DatosDelActivo,
} from '../../aplicacion/puertos/cargos-de-depreciacion.js';
import { ultimoDiaDelMes } from '../../dominio/meses.js';
import { ciclos } from './ciclos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';

/**
 * Lo que Cultivos sabe de los activos de Activos fijos (`usaTablasDe`): su código, descripción y clase (solo lectura) y
 * si son la plantación de alguna de sus plantaciones. La seguridad por empresa (RLS) limita lo que se ve.
 */
export class ActivosDeCultivosDrizzle implements ActivosDeCultivos {
  async datosDe(activoIds: string[]): Promise<Map<string, DatosDelActivo>> {
    if (activoIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        activoId: activos.id,
        codigo: activos.codigo,
        descripcion: activos.descripcion,
        claseId: activos.claseId,
        plantacionId: plantaciones.id,
      })
      .from(activos)
      .leftJoin(plantaciones, eq(plantaciones.activoFijoId, activos.id))
      .where(inArray(activos.id, activoIds));
    return new Map(filas.map((fila) => [fila.activoId, fila]));
  }

  async campanaAbierta(entrada: { plantacionId: string; mes: string }): Promise<CampanaAbierta | null> {
    const inicio = sql`coalesce(${ciclos.fechaDeSiembra}, ${ciclos.fechaDeSiembraPlaneada})`;
    const [fila] = await transaccionEnCurso()
      .select({ cicloId: ciclos.id, codigo: ciclos.codigo })
      .from(ciclos)
      .where(
        and(
          eq(ciclos.plantacionId, entrada.plantacionId),
          eq(ciclos.clase, 'campana'),
          inArray(ciclos.estado, ['planificado', 'en_curso']),
          sql`${inicio} <= ${ultimoDiaDelMes(entrada.mes)}`,
        ),
      )
      .orderBy(desc(inicio))
      .limit(1);
    return fila ?? null;
  }
}
