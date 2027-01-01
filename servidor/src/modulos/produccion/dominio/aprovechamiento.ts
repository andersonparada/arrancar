import { LoteMalEscrito } from './errores-de-orden.js';

/** Lo que entró y lo que salió de un lote en que todo se pesa, en diezmilésimas de libra. */
export interface Pesos {
  entrada: bigint;
  salida: bigint;
}

/** Cómo se compara lo que salió con lo normal de la receta: en peso, el % aprovechado; si no, la materia por unidad. */
export interface Aprovechamiento {
  forma: 'porcentaje' | 'materia_por_unidad';
  obtenido: number;
  normal: number;
}

export interface Tolerancias {
  /** Puntos de aprovechamiento desde los que se pregunta; 0, siempre; nulo, nunca. */
  puntos: number | null;
  /** El porcentaje de diferencia de la materia por unidad. */
  porcentaje: number | null;
}

/** Con lo que nace la configuración; el reporte juzga con ellas a quien dejó la suya vacía. */
export const TOLERANCIAS_DE_FABRICA = { puntos: 3, porcentaje: 10 } as const;

const enLibras = (peso: bigint) => (Number(peso) / 10_000).toLocaleString('es-GT', { maximumFractionDigits: 2 });

/** 0.01 libras: cada renglón llega redondeado al pasarlo a la unidad base y a libras. */
const MARGEN_DE_CONVERSION = 100n;

/** @throws LoteMalEscrito si salieron más libras de las que entraron, sin contar el redondeo de las conversiones. */
export function exigirQueNoSalgaMas({ entrada, salida }: Pesos): void {
  if (salida - entrada <= MARGEN_DE_CONVERSION) return;
  throw new LoteMalEscrito(
    `Salieron ${enLibras(salida)} libras y solo entraron ${enLibras(entrada)}. Revise los pesos.`,
  );
}

/** Lo que se sacó en peso, o cuánta materia prima llevó una unidad del primer principal (nada si no salió). */
export function aprovechamientoDe(
  { pesos, preparada, delPrincipal }: { pesos: Pesos | null; preparada: bigint; delPrincipal: bigint },
  normal: number,
): Aprovechamiento {
  if (pesos) return { forma: 'porcentaje', obtenido: (Number(pesos.salida) * 100) / Number(pesos.entrada), normal };
  const obtenido = delPrincipal > 0n ? Number(preparada) / Number(delPrincipal) : 0;
  return { forma: 'materia_por_unidad', obtenido, normal };
}

/** Si se aparta de lo normal lo bastante como para preguntar qué pasó. */
export function aprovechamientoSeAparta(
  { forma, obtenido, normal }: Aprovechamiento,
  { puntos, porcentaje }: Tolerancias,
): boolean {
  if (forma === 'porcentaje') return puntos !== null && Math.abs(obtenido - normal) >= puntos - 1e-9;
  if (porcentaje === null) return false;
  return obtenido === 0 || Math.abs(obtenido / normal - 1) * 100 > porcentaje + 1e-9;
}
