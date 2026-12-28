import { and, asc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillasDelGoce } from '../../aplicacion/puertos/puertos-de-anulacion-de-goce.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import type { PasoParaAnular, PlanillaQueEstorba } from '../../dominio/vacaciones/pasos-para-anular.js';
import { lista, type Fila } from './pendientes-para-finiquito.js';
import { planillas } from './planillas.tablas.js';

export class PlanillasDelGoceDrizzle implements PlanillasDelGoce {
  async citadas(planillaIds: readonly string[]): Promise<PlanillaQueEstorba[]> {
    if (planillaIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select * from planilla.planillas_citadas(${lista(planillaIds, 'uuid')})`,
    );
    const visibles = await this.visibles(planillaIds);
    return rows.map((fila) => citada(fila, visibles));
  }

  async complementariasSinAprobar(originalIds: readonly string[]) {
    if (originalIds.length === 0) return new Map<string, PasoParaAnular['planilla']>();
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select * from planilla.complementarias_sin_aprobar(${lista(originalIds, 'uuid')})`,
    );
    const visibles = await this.visibles(rows.map((fila) => String(fila['id'])));
    return new Map(rows.map((fila) => [String(fila['original_id']), complementaria(fila, visibles)]));
  }

  async calculadas(numeros: readonly number[], { desde, hasta }: Periodo): Promise<PlanillaQueEstorba[]> {
    if (numeros.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ id: planillas.id, numero: planillas.numero, anio: planillas.anio, tipo: planillas.tipo })
      .from(planillas)
      .where(
        and(
          inArray(planillas.numero, [...numeros]),
          eq(planillas.estado, 'calculada'),
          lte(planillas.desde, hasta),
          gte(planillas.hasta, desde),
        ),
      )
      .orderBy(asc(planillas.desde), asc(planillas.numero));
    const sinVer = numeros.filter((numero) => !filas.some((fila) => fila.numero === numero));
    return [
      ...filas.map((fila) => ({ ...fila, estado: 'calculada' as const, conPagos: false })),
      ...sinVer.map((numero) => soloConSuNumero(numero)),
    ];
  }

  private async visibles(planillaIds: readonly string[]): Promise<Set<string>> {
    if (planillaIds.length === 0) return new Set();
    const filas = await transaccionEnCurso()
      .select({ id: planillas.id })
      .from(planillas)
      .where(inArray(planillas.id, [...planillaIds]));
    return new Set(filas.map(({ id }) => id));
  }
}

const citada = (fila: Fila, visibles: Set<string>): PlanillaQueEstorba => ({
  id: visibles.has(String(fila['id'])) ? String(fila['id']) : null,
  numero: Number(fila['numero']),
  anio: Number(fila['anio']),
  tipo: fila['tipo'] as PlanillaQueEstorba['tipo'],
  estado: fila['estado'] as PlanillaQueEstorba['estado'],
  conPagos: Boolean(fila['con_pagos']),
});

const complementaria = (fila: Fila, visibles: Set<string>): PasoParaAnular['planilla'] => ({
  id: visibles.has(String(fila['id'])) ? String(fila['id']) : null,
  numero: Number(fila['numero']),
  anio: Number(fila['anio']),
  tipo: 'complementaria',
});

const soloConSuNumero = (numero: number): PlanillaQueEstorba => ({
  id: null,
  numero,
  anio: null,
  tipo: null,
  estado: 'calculada',
  conPagos: false,
});
