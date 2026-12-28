import { and, asc, eq, exists, gte, inArray, lte } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaCitada } from '../../aplicacion/dto/impresion.dto.js';
import { planillas } from './planillas.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { recibos } from './recibos.tablas.js';

const conSalario = () =>
  exists(
    transaccionEnCurso()
      .select({ id: lineasDeRecibo.id })
      .from(lineasDeRecibo)
      .where(
        and(
          eq(lineasDeRecibo.reciboId, recibos.id),
          inArray(lineasDeRecibo.naturaleza, ['salario_ordinario', 'salario_extraordinario']),
        ),
      ),
  );

/**
 * Las ordinarias y complementarias aprobadas o pagadas cuyo período cubre la fecha y cuyo recibo de la persona trae
 * salario: quien se olvidó en la ordinaria cobra en la complementaria, y esa es la que se cita (QA-10).
 */
export async function planillasQuePagaron(trabajadorId: string, fecha: string): Promise<PlanillaCitada[]> {
  const filas = await transaccionEnCurso()
    .select({ tipo: planillas.tipo, numero: planillas.numero, anio: planillas.anio })
    .from(recibos)
    .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
    .where(
      and(
        eq(recibos.trabajadorId, trabajadorId),
        inArray(planillas.tipo, ['ordinaria', 'complementaria']),
        inArray(planillas.estado, ['aprobada', 'pagada']),
        lte(planillas.desde, fecha),
        gte(planillas.hasta, fecha),
        conSalario(),
      ),
    )
    .orderBy(asc(planillas.anio), asc(planillas.numero));
  return filas as PlanillaCitada[];
}
