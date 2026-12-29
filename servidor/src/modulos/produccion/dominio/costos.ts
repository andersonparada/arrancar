/** Cuántas veces sigue «Poner al día todo» la cadena (de la salsa al platillo por lote) antes de dejar lo que reste. */
export const RONDAS_DE_PUESTA_AL_DIA = 20;

export interface MontoConFecha {
  fecha: string;
  montoCentavos: number;
}

export const sumaDe = (diferencias: readonly MontoConFecha[]): number =>
  diferencias.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);

/** La fecha de una diferencia nunca es anterior a la entrada del lote (§10.4). Falta llevarla al primer día abierto. */
export const nuncaAntesDelLote = (fechaDelLote: string, fecha: string): string =>
  fecha > fechaDelLote ? fecha : fechaDelLote;

export interface GrupoDeAjuste<T> {
  /** La del último cambio del grupo. */
  fecha: string;
  montoCentavos: number;
  diferencias: T[];
}

/**
 * Un ajuste por mes, para que lo de diciembre quede en su año: `fecha` es ya el día en que se asentaría cada una. Lo que
 * se anula dentro de un mes no se ajusta; lo de meses distintos no se compensa entre sí.
 */
export function gruposPorMes<T extends MontoConFecha>(diferencias: readonly T[]): GrupoDeAjuste<T>[] {
  const meses = new Map<string, T[]>();
  for (const una of diferencias) meses.set(una.fecha.slice(0, 7), [...(meses.get(una.fecha.slice(0, 7)) ?? []), una]);
  return [...meses]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, lista]) => ({
      fecha: lista.map(({ fecha }) => fecha).reduce((mayor, fecha) => (fecha > mayor ? fecha : mayor)),
      montoCentavos: sumaDe(lista),
      diferencias: lista,
    }))
    .filter(({ montoCentavos }) => montoCentavos !== 0);
}

export const finDelMes = (periodo: string): string => {
  const [anio, mes] = periodo.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
};
