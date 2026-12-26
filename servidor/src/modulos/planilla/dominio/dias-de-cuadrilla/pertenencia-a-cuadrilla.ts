import type * as tipos from './dias-sin-anotar.tipos.js';

export interface DeQuienEs {
  cuadrillas: readonly tipos.CuadrillaQueAnota[];
  asistencias: readonly tipos.AsistenciaAnotada[];
}

const rigeEl = (fecha: string) => (c: tipos.CuadrillaQueAnota) =>
  c.vigenteDesde <= fecha && (c.vigenteHasta === null || c.vigenteHasta >= fecha);

/** La cuadrilla con la que más ha venido la persona. */
function dondeMasVino(trabajadorId: string, { cuadrillas, asistencias }: DeQuienEs): string | null {
  const veces = new Map<string, number>();
  const propias = new Set(cuadrillas.map(({ id }) => id));
  for (const a of asistencias) {
    if (a.trabajadorId !== trabajadorId || !propias.has(a.cuadrillaId)) continue;
    veces.set(a.cuadrillaId, (veces.get(a.cuadrillaId) ?? 0) + 1);
  }
  return [...veces].sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;
}

const deSuFinca = (localidadId: string, cuadrillas: DeQuienEs['cuadrillas']) =>
  cuadrillas.filter((c) => c.localidadId === localidadId);

/**
 * De qué cuadrilla es en una fecha, entre las que rigen ese día: aquella con la que más ha venido o, si con ninguna, la
 * única de su finca. Nula si no se puede saber. Se decide por fecha para que cerrar una cuadrilla no calle los días
 * siguientes de su gente.
 */
export function cuadrillaDeLaFecha(tramo: tipos.TramoDeCondicion, fecha: string, de: DeQuienEs): string | null {
  const vigentes = de.cuadrillas.filter(rigeEl(fecha));
  const vino = dondeMasVino(tramo.trabajadorId, { cuadrillas: vigentes, asistencias: de.asistencias });
  if (vino) return vino;
  const suyas = deSuFinca(tramo.localidadId, vigentes);
  return suyas.length === 1 ? suyas[0]!.id : null;
}

/** Desde cuándo había quien anotara: la primera cuadrilla de su finca (o del grupo, si su finca no tiene). */
export function inicioDeLasCuadrillas(localidadId: string, cuadrillas: DeQuienEs['cuadrillas']): string {
  const enSuFinca = deSuFinca(localidadId, cuadrillas);
  return (enSuFinca.length > 0 ? enSuFinca : cuadrillas).map((c) => c.vigenteDesde).sort()[0]!;
}
