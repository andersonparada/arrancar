import { and, asc, between, eq, ne, notExists, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDePrestacionAnual,
  GrupoDelResumen,
  PlanillaDeLaPrestacion,
} from '../../aplicacion/prestacion-anual/puertos.js';
import type { TipoDePlanilla } from '../../dominio/datos-de-planilla.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { planillas } from './planillas.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

export class ConsultasDePrestacionAnualDrizzle implements ConsultasDePrestacionAnual {
  grupos(): Promise<GrupoDelResumen[]> {
    return transaccionEnCurso()
      .select({ id: gruposDePago.id, nombre: gruposDePago.nombre })
      .from(gruposDePago)
      .orderBy(asc(gruposDePago.nombre));
  }

  planillas(tipo: TipoDePlanilla, periodo: string): Promise<PlanillaDeLaPrestacion[]> {
    const { id, numero, anio, grupoDePagoId, estado, fechaDePago } = planillas;
    return transaccionEnCurso()
      .select({ id, numero, anio, grupoDePagoId, estado, fechaDePago })
      .from(planillas)
      .where(and(eq(planillas.tipo, tipo), eq(planillas.periodoDePrestacion, periodo), ne(estado, 'anulada')))
      .orderBy(asc(numero));
  }

  async terminadasSinFiniquito(desde: string, hasta: string) {
    const { id, trabajadorId, fechaDeFin } = relacionesLaborales;
    const liquidada = sql`(select 1 from planilla.recibos r where r.relacion_id = ${id} and r.tipo_de_planilla = 'finiquito' and r.vigente
      and exists (select 1 from planilla.planillas p where p.id = r.planilla_id and p.estado in ('aprobada', 'pagada')))`;
    const filas = await transaccionEnCurso()
      .select({ trabajadorId, fechaDeFin })
      .from(relacionesLaborales)
      .where(and(between(fechaDeFin, desde, hasta), notExists(liquidada)))
      .orderBy(asc(fechaDeFin), asc(id));
    return filas.map((fila) => ({ ...fila, fechaDeFin: fila.fechaDeFin! }));
  }
}
