/** Cuánto rindió un lote de varios productos, o varios juntos, contra lo normal de su receta. */
import { enFrase, unidadEnPlural } from '../../../core/compartido/dominio/unidades-en-frase.js';
import { aprovechamientoSeAparta, type Aprovechamiento, type Tolerancias } from '../aprovechamiento.js';

/** Algo que salió de un lote: cantidades en diezmilésimas de la unidad de la bodega, como en el kardex. */
export interface ProductoRendido {
  articuloId: string;
  nombre: string;
  unidad: string;
  buena: number;
  danada: number;
  /** En diezmilésimas de libra; nulo si no se pesa. */
  libras: number | null;
  costoCentavos: number;
  ventaCentavos: number;
}

export interface LoteRendido {
  ordenId: string;
  numero: number;
  fecha: string;
  recetaId: string;
  receta: string;
  /** Materia prima usada, en diezmilésimas de la unidad de la receta. */
  preparada: number;
  unidad: string;
  /** Lo que entró y salió en diezmilésimas de libra; nulo si algo no se pesa. */
  pesos: { entrada: number; salida: number } | null;
  /**
   * El primer producto principal de la receta, con lo que salió en la unidad de la receta; `salio` nulo si ya no se
   * puede pasar a esa unidad. Nulo si no hace falta (el lote se mide en peso).
   */
  principal: { nombre: string; unidad: string; salio: number | null } | null;
  /** Lo normal de la receta, ya en la misma forma en que se mide este lote; nulo si no lo tiene. */
  normal: number | null;
  /** Vacío: se perdió todo. */
  productos: ProductoRendido[];
}

export const APROVECHADO = '% aprovechado';
export const SE_PERDIO_TODO = 'Se perdió todo';

/** En qué se dice cuánto rindió: «% aprovechado» o «litros por libra de queso». Lo de distinta medida no se junta. */
export function medidaDe({ pesos, productos, principal, unidad }: LoteRendido): string {
  if (!productos.length) return SE_PERDIO_TODO;
  if (pesos) return APROVECHADO;
  if (!principal) return '';
  return `${unidadEnPlural(unidad)} por ${enFrase(principal.unidad)} de ${enFrase(principal.nombre)}`;
}

export interface Rendimiento {
  /** Todo en diezmilésimas de `unidad`; salida y merma solo cuando todo se pesa. */
  entro: number;
  salio: number | null;
  merma: number | null;
  unidad: string;
  medida: string;
  real: number | null;
  normal: number | null;
}

const suma = <T>(lista: readonly T[], de: (uno: T) => number) => lista.reduce((total, uno) => total + de(uno), 0);

/** Lo normal de varios lotes, pesando cada uno por lo que le entró; solo cuentan los que lo tienen. */
function normalDe(lotes: readonly LoteRendido[], enPeso: boolean): number | null {
  const conNormal = lotes.filter((lote) => lote.normal !== null);
  if (!conNormal.length) return null;
  const entrada = (lote: LoteRendido) => lote.pesos?.entrada ?? lote.preparada;
  const total = suma(conNormal, entrada);
  return enPeso
    ? suma(conNormal, (lote) => lote.normal! * entrada(lote)) / total
    : total / suma(conNormal, (lote) => entrada(lote) / lote.normal!);
}

/** La materia prima por unidad del principal; no cuentan los lotes de los que no se sabe cuánto salió. */
function porUnidadDe(lotes: readonly LoteRendido[]): Pick<Rendimiento, 'real' | 'normal'> {
  const sabidos = lotes.filter((lote) => lote.principal?.salio !== null);
  const salieron = suma(sabidos, (lote) => lote.principal?.salio ?? 0);
  const real = salieron > 0 ? suma(sabidos, (lote) => lote.preparada) / salieron : null;
  return { real, normal: normalDe(sabidos.length ? sabidos : lotes, false) };
}

/** El de uno o varios lotes de la misma medida. */
export function rendimientoDe(lotes: readonly LoteRendido[]): Rendimiento {
  const primero = lotes[0]!;
  const medida = medidaDe(primero);
  const enPeso = medida === APROVECHADO;
  const entro = suma(lotes, (lote) => (enPeso ? lote.pesos!.entrada : lote.preparada));
  const base = { entro, unidad: enPeso ? 'libras' : primero.unidad, medida };
  const nada = { salio: null, merma: null, real: null, normal: null };
  if (medida === SE_PERDIO_TODO) return { ...base, ...nada };
  if (!enPeso) return { ...base, ...nada, ...porUnidadDe(lotes) };
  const salio = suma(lotes, (lote) => lote.pesos!.salida);
  return { ...base, salio, merma: entro - salio, real: (salio * 100) / entro, normal: normalDe(lotes, true) };
}

/** Una diferencia menor que esta parte de lo normal es ruido de la báscula: 3.51 litros por 3.5 es «lo normal». */
const CASI_IGUAL = 0.01;

/** Frente a lo normal; «menos» es rendir menos, fuera de lo que la empresa acepta sin preguntar qué pasó. */
export type Resultado = 'menos' | 'un_poco_menos' | 'igual' | 'mas';

/** Cómo se compara, en las mismas cifras que se ven para no marcar una diferencia que en pantalla es cero. */
function comparacionDe(real: number, normal: number, enPeso: boolean) {
  const decimales = enPeso ? 1 : 2;
  const diferencia = Number(real.toFixed(decimales)) - Number(normal.toFixed(decimales));
  return {
    peor: diferencia !== 0 && diferencia > 0 !== enPeso,
    casi: diferencia === 0 || Math.abs(diferencia) < normal * CASI_IGUAL,
  };
}

/** Si lo que rindió menos se sale de lo que la empresa acepta; sin tolerancia anotada, cualquier cosa cuenta. */
function seSale({ forma, obtenido, normal }: Aprovechamiento, { puntos, porcentaje }: Tolerancias): boolean {
  const exigentes = { puntos: puntos ?? 0, porcentaje: porcentaje ?? 0 };
  return aprovechamientoSeAparta({ forma, obtenido, normal }, exigentes);
}

/** Nulo si no hay con qué comparar. En «% aprovechado» más es mejor; en materia por unidad, menos. */
export function resultadoDe({ real, normal, medida }: Rendimiento, tolerancias: Tolerancias): Resultado | null {
  if (real === null || normal === null) return null;
  const enPeso = medida === APROVECHADO;
  const { peor, casi } = comparacionDe(real, normal, enPeso);
  const forma = enPeso ? 'porcentaje' : 'materia_por_unidad';
  if (peor && seSale({ forma, obtenido: real, normal }, tolerancias)) return 'menos';
  if (casi) return 'igual';
  return peor ? 'un_poco_menos' : 'mas';
}
