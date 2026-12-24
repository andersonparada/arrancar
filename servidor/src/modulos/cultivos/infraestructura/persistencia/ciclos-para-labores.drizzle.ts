import { asc, eq, inArray, and } from 'drizzle-orm';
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

/** Las siembras abiertas de una finca, con sus lotes; la RLS deja solo las que el usuario ve. */
export async function ciclosAbiertosDe(localidadId: string): Promise<CicloAbiertoDeLaFinca[]> {
  const filas = await transaccionEnCurso()
    .select({
      cicloId: ciclos.id,
      codigo: ciclos.codigo,
      nombre: ciclos.nombre,
      cultivo: cultivos.nombre,
      siembraPlaneada: ciclos.fechaDeSiembraPlaneada,
    })
    .from(ciclos)
    .innerJoin(cultivos, eq(cultivos.id, ciclos.cultivoId))
    .where(and(eq(ciclos.localidadId, localidadId), inArray(ciclos.estado, ['planificado', 'en_curso'])))
    .orderBy(asc(ciclos.nombre), asc(ciclos.codigo));
  const lotes = await parcelasDe(filas.map(({ cicloId }) => cicloId));
  return filas.map((ciclo) => ({
    ...ciclo,
    parcelas: lotes.filter((l) => l.cicloId === ciclo.cicloId).map(({ cicloId: _, ...lote }) => lote),
  }));
}
