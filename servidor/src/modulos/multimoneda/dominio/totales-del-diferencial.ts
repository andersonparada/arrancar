import type { LineaDeDiferencial } from './calcular-diferencial.js';

/** Sumas en quetzales de un grupo de líneas; `ganancias` y `perdidas` suman el resultado de cada línea según su signo. */
export interface TotalesDelDiferencial {
  realizadoCentavos: number;
  noRealizadoCentavos: number;
  reversionCentavos: number;
  gananciasCentavos: number;
  /** Negativa o cero. */
  perdidasCentavos: number;
  resultadoCentavos: number;
}

export interface TotalesPorNaturaleza extends TotalesDelDiferencial {
  naturaleza: LineaDeDiferencial['naturaleza'];
}

const VACIOS: TotalesDelDiferencial = {
  realizadoCentavos: 0,
  noRealizadoCentavos: 0,
  reversionCentavos: 0,
  gananciasCentavos: 0,
  perdidasCentavos: 0,
  resultadoCentavos: 0,
};

/** Suma las líneas en un solo grupo. */
export function totalizar(lineas: readonly LineaDeDiferencial[]): TotalesDelDiferencial {
  return lineas.reduce<TotalesDelDiferencial>(
    (suma, linea) => ({
      realizadoCentavos: suma.realizadoCentavos + linea.realizadoCentavos,
      noRealizadoCentavos: suma.noRealizadoCentavos + linea.noRealizadoCentavos,
      reversionCentavos: suma.reversionCentavos + linea.reversionCentavos,
      gananciasCentavos: suma.gananciasCentavos + Math.max(linea.resultadoCentavos, 0),
      perdidasCentavos: suma.perdidasCentavos + Math.min(linea.resultadoCentavos, 0),
      resultadoCentavos: suma.resultadoCentavos + linea.resultadoCentavos,
    }),
    VACIOS,
  );
}

/** Los totales de cada naturaleza que aparece, en el orden en que aparecen. */
export function totalizarPorNaturaleza(lineas: readonly LineaDeDiferencial[]): TotalesPorNaturaleza[] {
  const naturalezas = [...new Set(lineas.map((linea) => linea.naturaleza))];
  return naturalezas.map((naturaleza) => ({
    naturaleza,
    ...totalizar(lineas.filter((linea) => linea.naturaleza === naturaleza)),
  }));
}
