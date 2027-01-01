/** Cuánto rindió un lote de varios productos, o varios juntos, contra lo normal de su receta. */
import { enFrase, unidadEnPlural } from '../../../core/compartido/dominio/unidades-en-frase.js';
import type { ClaseDeProducto } from '../productos.js';

/** Algo que salió de un lote: cantidades en diezmilésimas de la unidad de la bodega, como en el kardex. */
export interface ProductoRendido {
  articuloId: string;
  nombre: string;
  unidad: string;
  clase: ClaseDeProducto;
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
  /** Por qué no lo tiene: la receta no lo dice, o este lote se midió de otra forma que ella. */
  sinNormal?: 'sin_normal' | 'otra_medida';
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
  /** La unidad del principal, cuando se mide «por» ella; nula en peso. */
  porCada: string | null;
  /** Por qué no se puede comparar; nulo si se puede, o si se perdió todo. */
  sinJuicio: MotivoSinJuicio | null;
}

export type MotivoSinJuicio = 'sin_normal' | 'otra_medida' | 'sin_conversion' | 'sin_principal';

function motivoDe(lotes: readonly LoteRendido[], { real, normal }: Pick<Rendimiento, 'real' | 'normal'>) {
  if (real !== null && normal !== null) return null;
  if (real === null && lotes.some((lote) => lote.principal?.salio === null)) return 'sin_conversion';
  if (normal !== null) return 'sin_principal';
  return lotes[0]!.sinNormal ?? 'sin_normal';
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

function enPesoDe(lotes: readonly LoteRendido[], entro: number) {
  const salio = suma(lotes, (lote) => lote.pesos!.salida);
  return { salio, merma: entro - salio, real: (salio * 100) / entro, normal: normalDe(lotes, true) };
}

/** El de uno o varios lotes de la misma medida. */
export function rendimientoDe(lotes: readonly LoteRendido[]): Rendimiento {
  const primero = lotes[0]!;
  const medida = medidaDe(primero);
  const enPeso = medida === APROVECHADO;
  const entro = suma(lotes, (lote) => (enPeso ? lote.pesos!.entrada : lote.preparada));
  const porCada = enPeso ? null : (primero.principal?.unidad ?? null);
  const base = { entro, unidad: enPeso ? 'libras' : primero.unidad, medida, porCada };
  const nada = { salio: null, merma: null, real: null, normal: null, sinJuicio: null };
  if (medida === SE_PERDIO_TODO) return { ...base, ...nada };
  const cifras = { ...base, ...nada, ...(enPeso ? enPesoDe(lotes, entro) : porUnidadDe(lotes)) };
  return { ...cifras, sinJuicio: motivoDe(lotes, cifras) };
}
