import type * as tipos from './dias-sin-anotar.tipos.js';

export interface DeQuienEs {
  cuadrillas: readonly tipos.CuadrillaQueAnota[];
  asistencias: readonly tipos.AsistenciaAnotada[];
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

const deSuFinca = (localidadId: string, cuadrillas: DeQuienEs['cuadrillas']) =>
  cuadrillas.filter((c) => c.localidadId === localidadId);

/**
 * De qué cuadrilla es: aquella con la que ha venido o, si nunca se anotó, la única de su finca. Nula si no se puede saber.
 */
export function cuadrillaDeLaPersona(tramo: tipos.TramoDeCondicion, de: DeQuienEs): string | null {
  const vino = dondeMasVino(tramo.trabajadorId, de);
  if (vino) return vino;
  const suyas = deSuFinca(tramo.localidadId, de.cuadrillas);
  return suyas.length === 1 ? suyas[0]!.id : null;
}

/**
 * Entre qué fechas se puede esperar algo de la persona: lo que dura su cuadrilla. Sin saber cuál es, desde que empezó la
 * primera de su finca (o del grupo, si su finca no tiene): antes nadie podía anotarla.
 */
export function vigenciaEsperada(
  cuadrillaId: string | null,
  localidadId: string,
  cuadrillas: DeQuienEs['cuadrillas'],
): { desde: string; hasta: string | null } {
  const suya = cuadrillas.find((c) => c.id === cuadrillaId);
  if (suya) return { desde: suya.vigenteDesde, hasta: suya.vigenteHasta };
  const enSuFinca = deSuFinca(localidadId, cuadrillas);
  const inicios = (enSuFinca.length > 0 ? enSuFinca : cuadrillas).map((c) => c.vigenteDesde);
  return { desde: inicios.sort()[0]!, hasta: null };
}
