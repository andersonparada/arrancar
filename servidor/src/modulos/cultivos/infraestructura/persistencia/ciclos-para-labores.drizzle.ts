import { and, asc, eq, gte, inArray, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { CicloAbiertoDeLaFinca } from '../../aplicacion/puertos/labores-del-dia.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { cultivos } from './cultivos.tablas.js';

async function parcelasDe(cicloIds: string[]) {
  if (cicloIds.length === 0) return [];
  const pc = parcelasDeCiclos;
  return transaccionEnCurso()
    .select({
      cicloId: pc.cicloId,
      parcelaId: pc.parcelaId,
      codigo: parcelas.codigo,
      nombre: parcelas.nombre,
      areaM2: pc.areaSembradaM2,
    })
    .from(pc)
    .innerJoin(parcelas, eq(parcelas.id, pc.parcelaId))
    .where(inArray(pc.cicloId, cicloIds))
    .orderBy(asc(parcelas.codigo));
}

/** Abiertas, o cerradas en esa fecha o después: su trabajo de antes del cierre todavía se anota. */
const admiteElTrabajoDel = (fecha: string) =>
  or(
    inArray(ciclos.estado, ['planificado', 'en_curso']),
    and(eq(ciclos.estado, 'cerrado'), gte(ciclos.fechaDeCierre, fecha)),
  );

/** Las siembras de una finca donde se anota el trabajo de una fecha, con sus lotes; la RLS deja las que el usuario ve. */
export async function ciclosParaLaFecha(localidadId: string, fecha: string): Promise<CicloAbiertoDeLaFinca[]> {
  const filas = await transaccionEnCurso()
    .select({
      cicloId: ciclos.id,
      codigo: ciclos.codigo,
      nombre: ciclos.nombre,
      cultivo: cultivos.nombre,
      siembraPlaneada: ciclos.fechaDeSiembraPlaneada,
      cerradaEl: ciclos.fechaDeCierre,
    })
    .from(ciclos)
    .innerJoin(cultivos, eq(cultivos.id, ciclos.cultivoId))
    .where(and(eq(ciclos.localidadId, localidadId), admiteElTrabajoDel(fecha)))
    .orderBy(asc(ciclos.nombre), asc(ciclos.codigo));
  const lotes = await parcelasDe(filas.map(({ cicloId }) => cicloId));
  return filas.map((ciclo) => ({
    ...ciclo,
    parcelas: lotes.filter((l) => l.cicloId === ciclo.cicloId).map(({ cicloId: _, ...lote }) => lote),
  }));
}
