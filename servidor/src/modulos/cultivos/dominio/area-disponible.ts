/** Un rango de fechas `AAAA-MM-DD`; sin `hasta`, sigue abierto. */
export interface RangoDeFechas {
  desde: string;
  hasta: string | null;
}

/** Lo que un ciclo abierto ocupa de una parcela (`diseno-cultivos.md` §3.3). */
export interface OcupacionDeParcela extends RangoDeFechas {
  cicloId: string;
  /** Centésimas de m², como el resto de las superficies. */
  areaCentesimas: number;
  /** Un ciclo asociado (cultivo intercalado con costos propios) no suma: comparte el m² del principal. */
  asociado: boolean;
}

/** Si dos rangos tienen algún día en común (los extremos cuentan). */
export function seTraslapan(a: RangoDeFechas, b: RangoDeFechas): boolean {
  const empiezaDespues = (x: RangoDeFechas, y: RangoDeFechas) => y.hasta !== null && x.desde > y.hasta;
  return !empiezaDespues(a, b) && !empiezaDespues(b, a);
}

/** Las centésimas de m² que ocupan, dentro del rango, los ciclos abiertos que no son asociados. */
export function areaOcupada(ocupaciones: readonly OcupacionDeParcela[], rango: RangoDeFechas): number {
  return ocupaciones
    .filter((ocupacion) => !ocupacion.asociado && seTraslapan(ocupacion, rango))
    .reduce((suma, ocupacion) => suma + ocupacion.areaCentesimas, 0);
}

/** Lo que queda libre de la superficie útil en el rango; negativo si ya no cabe. */
export function areaLibre(
  utilCentesimas: number,
  ocupaciones: readonly OcupacionDeParcela[],
  rango: RangoDeFechas,
): number {
  return utilCentesimas - areaOcupada(ocupaciones, rango);
}
