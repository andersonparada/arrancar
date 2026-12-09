import { and, desc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDePlanillas, PlanillaDto } from '../../aplicacion/dto/planilla.dto.js';
import type { ConsultasDePlanillas } from '../../aplicacion/puertos/puertos-de-planillas.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import { mapeadorDePlanilla } from './planilla.mapeador.js';
import { planillas } from './planillas.tablas.js';

/** Las ordinarias que cuentan para el siguiente período y para los cruces: todas menos las anuladas. */
const ordinariaVigenteDelGrupo = (grupoDePagoId: string) =>
  and(eq(planillas.grupoDePagoId, grupoDePagoId), eq(planillas.tipo, 'ordinaria'), ne(planillas.estado, 'anulada'));

export class ConsultasDePlanillasDrizzle implements ConsultasDePlanillas {
  async listar(filtro: FiltroDePlanillas): Promise<PlanillaDto[]> {
    const condiciones = [
      filtro.grupoDePagoId === undefined ? undefined : eq(planillas.grupoDePagoId, filtro.grupoDePagoId),
      filtro.estado === undefined ? undefined : eq(planillas.estado, filtro.estado),
      filtro.anio === undefined ? undefined : eq(planillas.anio, filtro.anio),
    ];
    const filas = await transaccionEnCurso()
      .select()
      .from(planillas)
      .where(and(...condiciones))
      .orderBy(desc(planillas.desde), desc(planillas.numero));
    return filas.map(mapeadorDePlanilla.aDto);
  }

  async obtener(planillaId: string): Promise<PlanillaDto> {
    const [fila] = await transaccionEnCurso().select().from(planillas).where(eq(planillas.id, planillaId));
    if (!fila) throw new RecursoNoEncontrado('La planilla');
    return mapeadorDePlanilla.aDto(fila);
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
