import { and, eq, inArray, isNull, notInArray, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDePagosDePrestacion,
  PagoDePrestacionBuscado,
} from '../../aplicacion/puertos/puertos-de-pagos-de-prestacion.js';
import { conceptos } from './conceptos.tablas.js';
import { novedades } from './novedades.tablas.js';
import { planillas } from './planillas.tablas.js';

/** Lo que las novedades vigentes dicen de los pagos de aguinaldo y de Bono 14, bajo la seguridad por empresa, localidad y grupo (RLS). */
export class ConsultasDePagosDePrestacionDrizzle implements ConsultasDePagosDePrestacion {
  async existeIgual(pago: PagoDePrestacionBuscado): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: novedades.id })
      .from(novedades)
      .where(
        and(
          eq(novedades.estado, 'vigente'),
          eq(novedades.clase, 'monto'),
          eq(novedades.trabajadorId, pago.trabajadorId),
          eq(novedades.conceptoId, pago.conceptoId),
          eq(novedades.fecha, pago.fecha),
          eq(novedades.periodoDePrestacion, pago.periodoDePrestacion),
          sql`${novedades.monto} = ${pago.monto}::numeric`,
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async pendientesDelPeriodo(datos: {
    trabajadorId: string;
    prestacion: 'aguinaldo' | 'bono_14';
    periodo: string;
  }): Promise<number> {
    const filas = await transaccionEnCurso()
      .select({ monto: novedades.monto })
      .from(novedades)
      .innerJoin(conceptos, eq(conceptos.id, novedades.conceptoId))
      .leftJoin(planillas, eq(planillas.id, novedades.planillaId))
      .where(
        and(
          eq(novedades.estado, 'vigente'),
          eq(novedades.clase, 'monto'),
          eq(novedades.trabajadorId, datos.trabajadorId),
          eq(novedades.periodoDePrestacion, datos.periodo),
          eq(conceptos.naturaleza, datos.prestacion),
          or(isNull(planillas.id), notInArray(planillas.estado, ['aprobada', 'pagada'])),
        ),
      );
    return filas.reduce((suma, { monto }) => suma + aCentavos(monto ?? '0'), 0);
  }

  async planillasDe(planillaIds: string[]): Promise<Map<string, { numero: number; estado: string }>> {
    if (planillaIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: planillas.id, numero: planillas.numero, estado: planillas.estado })
      .from(planillas)
      .where(inArray(planillas.id, planillaIds));
    return new Map(filas.map(({ id, numero, estado }) => [id, { numero, estado }]));
  }
}
