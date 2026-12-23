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

/**
 * Lo que está sembrado a la vez, en el inicio del rango y en cada fecha dentro de él en que empieza otra siembra (solo
 * ahí puede subir la ocupación). Dos siembras que no coinciden entre sí no se suman; los asociados no cuentan.
 */
export function momentosDeOcupacion<T extends OcupacionDeParcela>(
  ocupaciones: readonly T[],
  rango: RangoDeFechas,
): T[][] {
  const delRango = ocupaciones.filter((ocupacion) => !ocupacion.asociado && seTraslapan(ocupacion, rango));
  const fechas = [rango.desde, ...delRango.map(({ desde }) => desde).filter((desde) => desde > rango.desde)];
  return fechas.map((fecha) => delRango.filter((o) => seTraslapan(o, { desde: fecha, hasta: fecha })));
}

const sumarAreas = (partes: ReadonlyArray<{ areaCentesimas: number }>): number =>
  partes.reduce((suma, parte) => suma + parte.areaCentesimas, 0);

/** La mayor ocupación simultánea, en centésimas de m², que tienen dentro del rango los ciclos abiertos. */
export function areaOcupada(ocupaciones: readonly OcupacionDeParcela[], rango: RangoDeFechas): number {
  return Math.max(...momentosDeOcupacion(ocupaciones, rango).map(sumarAreas));
}

/** Una parte de lo sembrado en un terreno: en él mismo o en una de sus divisiones. */
export interface ParteSembrada {
  parcelaId: string;
  areaCentesimas: number;
}

/** Lo sembrado a la vez en un terreno. */
export interface SumaEnElTerreno<T extends ParteSembrada = ParteSembrada> {
  partes: readonly T[];
  ocupadaCentesimas: number;
  /** Si en la suma entra alguna división del terreno. */
  entreDivisiones: boolean;
  /**
   * Lo que puede sobrar solo por redondeo: cada medida y cada área se redondean por separado, así que la suma de las
   * divisiones admite una centésima de m² por parte sumada. Sin divisiones la comparación es exacta.
   */
  holguraCentesimas: number;
}

function sumaEn<T extends ParteSembrada>(terrenoId: string, partes: readonly T[]): SumaEnElTerreno<T> {
  const entreDivisiones = partes.some((parte) => parte.parcelaId !== terrenoId);
  const holguraCentesimas = entreDivisiones ? partes.length : 0;
  return { partes, ocupadaCentesimas: sumarAreas(partes), entreDivisiones, holguraCentesimas };
}

/** El momento en que el terreno está más lleno, descontado lo que puede ser redondeo. */
export function momentoMasLleno<T extends ParteSembrada>(
  terrenoId: string,
  momentos: ReadonlyArray<readonly T[]>,
): SumaEnElTerreno<T> {
  const firme = (suma: SumaEnElTerreno<T>) => suma.ocupadaCentesimas - suma.holguraCentesimas;
  return momentos
    .map((partes) => sumaEn(terrenoId, partes))
    .reduce((peor, suma) => (firme(suma) > firme(peor) ? suma : peor));
}

/** Si lo sumado pasa de la superficie útil por más de lo que explica el redondeo. */
export function noCabeEn(suma: SumaEnElTerreno, utilCentesimas: number): boolean {
  return suma.ocupadaCentesimas - suma.holguraCentesimas > utilCentesimas;
}

/** Lo que queda libre de la superficie útil en el rango; negativo si ya no cabe. */
export function areaLibre(
  utilCentesimas: number,
  ocupaciones: readonly OcupacionDeParcela[],
  rango: RangoDeFechas,
): number {
  return utilCentesimas - areaOcupada(ocupaciones, rango);
}
