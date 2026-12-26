import type * as tipos from './dias-sin-anotar.tipos.js';

export interface DeQuienEs {
  cuadrillas: readonly tipos.CuadrillaQueAnota[];
  asistencias: readonly tipos.AsistenciaAnotada[];
  dias: readonly tipos.DiaAnotadoDeCuadrilla[];
}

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

const ultimoDiaConGente = (cuadrillaId: string, { dias }: DeQuienEs): string =>
  dias
    .filter((d) => d.cuadrillaId === cuadrillaId && d.conGente)
    .map(({ fecha }) => fecha)
    .sort()
    .at(-1) ?? '';

/**
 * De qué cuadrilla es: aquella con la que ha venido o, si nunca se anotó, la única de su finca cuyo último día con gente es
 * anterior a su ingreso (como la propone El día de la cuadrilla). Nula si no se puede saber.
 */
export function cuadrillaDeLaPersona(tramo: tipos.TramoDeCondicion, de: DeQuienEs): string | null {
  const vino = dondeMasVino(tramo.trabajadorId, de);
  if (vino) return vino;
  const suyas = de.cuadrillas.filter(
    ({ id, localidadId }) => localidadId === tramo.localidadId && tramo.fechaDeInicio > ultimoDiaConGente(id, de),
  );
  return suyas.length === 1 ? suyas[0]!.id : null;
}
