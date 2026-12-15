import type { EstadoDePlanilla, Planilla } from '../../servicios/planillas.api';

export interface FiltrosDePlanillas {
  grupoDePagoId: string | null;
  estado: EstadoDePlanilla | null;
  anio: number | null;
}

export const SIN_FILTROS_DE_PLANILLAS: FiltrosDePlanillas = { grupoDePagoId: null, estado: null, anio: null };

/** Las más recientes primero: por el fin del período y, si coincide, por su número. */
export function ordenarPlanillas(planillas: Planilla[]): Planilla[] {
  return [...planillas].sort((a, b) => b.hasta.localeCompare(a.hasta) || b.numero - a.numero);
}

/** Las planillas que cumplen todos los filtros puestos, de la más reciente a la más antigua. */
export function filtrarPlanillas(planillas: Planilla[], filtros: FiltrosDePlanillas): Planilla[] {
  return ordenarPlanillas(
    planillas.filter(
      (p) =>
        (!filtros.grupoDePagoId || p.grupoDePagoId === filtros.grupoDePagoId) &&
        (!filtros.estado || p.estado === filtros.estado) &&
        (!filtros.anio || p.anio === filtros.anio),
    ),
  );
}

/** Los años que hay entre las planillas, del más reciente al más antiguo. */
export function aniosDePlanillas(planillas: Planilla[]): number[] {
  return [...new Set(planillas.map((p) => p.anio))].sort((a, b) => b - a);
}

/** Cuántas planillas hay en cada estado, para avisar de las que están esperando algo. */
export function contarPorEstado(planillas: Planilla[]): Partial<Record<EstadoDePlanilla, number>> {
  const cuentas: Partial<Record<EstadoDePlanilla, number>> = {};
  for (const p of planillas) cuentas[p.estado] = (cuentas[p.estado] ?? 0) + 1;
  return cuentas;
}
