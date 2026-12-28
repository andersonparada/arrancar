import { and, asc, desc, eq, getTableColumns, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDePlanillas, PlanillaDto } from '../../aplicacion/dto/planilla.dto.js';
import type { ConsultasDePlanillas } from '../../aplicacion/puertos/puertos-de-planillas.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { mapeadorDePlanilla } from './planilla.mapeador.js';
import { planillas } from './planillas.tablas.js';
import { entregaDeLaPlanilla } from './entrega-de-la-planilla.js';

/** Las ordinarias que cuentan para el siguiente período y para los cruces: todas menos las anuladas. */
const ordinariaVigenteDelGrupo = (grupoDePagoId: string) =>
  and(eq(planillas.grupoDePagoId, grupoDePagoId), eq(planillas.tipo, 'ordinaria'), ne(planillas.estado, 'anulada'));

const columnasConReintegros = {
  fila: getTableColumns(planillas),
  totalReintegros: sql<string>`planilla.reintegros_de_la_planilla(${planillas.id})::text`,
};

const aDto = ({ fila, totalReintegros }: { fila: typeof planillas.$inferSelect; totalReintegros: string }) =>
  mapeadorDePlanilla.aDto(fila, totalReintegros);

export class ConsultasDePlanillasDrizzle implements ConsultasDePlanillas {
  async listar(filtro: FiltroDePlanillas): Promise<PlanillaDto[]> {
    const condiciones = [
      filtro.grupoDePagoId === undefined ? undefined : eq(planillas.grupoDePagoId, filtro.grupoDePagoId),
      filtro.estado === undefined ? undefined : eq(planillas.estado, filtro.estado),
      filtro.anio === undefined ? undefined : eq(planillas.anio, filtro.anio),
    ];
    const filas = await transaccionEnCurso()
      .select(columnasConReintegros)
      .from(planillas)
      .where(and(...condiciones))
      .orderBy(desc(planillas.desde), desc(planillas.numero));
    return filas.map(aDto);
  }

  async obtener(planillaId: string): Promise<PlanillaDto> {
    const [encontrada] = await transaccionEnCurso()
      .select(columnasConReintegros)
      .from(planillas)
      .where(eq(planillas.id, planillaId));
    if (!encontrada) throw new RecursoNoEncontrado('La planilla');
    const planilla = aDto(encontrada);
    if (planilla.estado !== 'pagada') return planilla;
    const entrega = await entregaDeLaPlanilla(planillaId);
    return entrega ? { ...planilla, entrega } : planilla;
  }

  async ultimoPeriodoDelGrupo(grupoDePagoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ hasta: planillas.hasta })
      .from(planillas)
      .where(ordinariaVigenteDelGrupo(grupoDePagoId))
      .orderBy(desc(planillas.hasta))
      .limit(1);
    return fila?.hasta ?? null;
  }

  async primerDiaAnotado(grupoDePagoId: string, desde: string | null): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: diasDeCuadrilla.fecha })
      .from(diasDeCuadrilla)
      .where(
        and(
          eq(diasDeCuadrilla.grupoDePagoId, grupoDePagoId),
          eq(diasDeCuadrilla.estado, 'vigente'),
          eq(diasDeCuadrilla.nadieTrabajo, false),
          desde === null ? undefined : gte(diasDeCuadrilla.fecha, desde),
        ),
      )
      .orderBy(asc(diasDeCuadrilla.fecha))
      .limit(1);
    return fila?.fecha ?? null;
  }

  async hayOrdinariaQueSeCruza(grupoDePagoId: string, periodo: Periodo): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: planillas.id })
      .from(planillas)
      .where(
        and(
          ordinariaVigenteDelGrupo(grupoDePagoId),
          lte(planillas.desde, periodo.hasta),
          gte(planillas.hasta, periodo.desde),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async hayComplementariaPendiente(originalId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: planillas.id })
      .from(planillas)
      .where(and(eq(planillas.complementaA, originalId), inArray(planillas.estado, ['borrador', 'calculada'])))
      .limit(1);
    return fila !== undefined;
  }
}
