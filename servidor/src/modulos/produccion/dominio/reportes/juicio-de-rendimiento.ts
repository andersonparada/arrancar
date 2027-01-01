/** Qué decir de lo que rindió un lote frente a lo normal. Se juzga con las cifras exactas, como en la ficha. */
import { enFrase, unidadSegun } from '../../../core/compartido/dominio/unidades-en-frase.js';
import {
  aprovechamientoSeAparta,
  TOLERANCIAS_DE_FABRICA,
  type Aprovechamiento,
  type Tolerancias,
} from '../aprovechamiento.js';
import { APROVECHADO, type Rendimiento } from './rendimiento-de-lote.js';

/**
 * «Menos» y «mucho más» se salen de lo que se acepta sin preguntar qué pasó; «un poco menos» y «más», no. Rendir de
 * menos o de más se dice por la materia prima: en «% aprovechado» sacar más; por unidad, usar menos.
 */
export type Resultado = 'menos' | 'un_poco_menos' | 'igual' | 'mas' | 'mucho_mas';

/** Lo que no se distingue de lo normal: puntos de aprovechamiento, o por ciento de la materia por unidad. */
const PISO = { puntos: 1, porcentaje: 3, estricto: 1 };
const REDONDEO = 1e-9;

type Efectivas = Record<keyof Tolerancias, number>;

/** Vacía quiere decir «no me pregunte al anotar», no «todo está mal»: aquí se juzga con la de fábrica. */
const efectivas = ({ puntos, porcentaje }: Tolerancias): Efectivas => ({
  puntos: puntos ?? TOLERANCIAS_DE_FABRICA.puntos,
  porcentaje: porcentaje ?? TOLERANCIAS_DE_FABRICA.porcentaje,
});

/** Si la diferencia es ruido de la báscula. Quien pide menos que el piso lo baja, nunca hasta cero. */
function esLoNormal({ forma, obtenido, normal }: Aprovechamiento, { porcentaje }: Efectivas): boolean {
  if (forma === 'porcentaje') return Math.abs(obtenido - normal) <= PISO.puntos + REDONDEO;
  const piso = porcentaje < PISO.porcentaje ? PISO.estricto : PISO.porcentaje;
  return Math.abs(obtenido / normal - 1) * 100 <= piso + REDONDEO;
}

/** Nulo si no hay con qué comparar. */
export function resultadoDe({ real, normal, medida }: Rendimiento, tolerancias: Tolerancias): Resultado | null {
  if (real === null || normal === null) return null;
  const enPeso = medida === APROVECHADO;
  const cifras: Aprovechamiento = { forma: enPeso ? 'porcentaje' : 'materia_por_unidad', obtenido: real, normal };
  const aceptadas = efectivas(tolerancias);
  if (esLoNormal(cifras, aceptadas)) return 'igual';
  const seSale = aprovechamientoSeAparta(cifras, aceptadas);
  if (real > normal !== enPeso) return seSale ? 'menos' : 'un_poco_menos';
  return seSale ? 'mucho_mas' : 'mas';
}

/** «5.0 puntos menos» o «usó 0.50 litros más por libra»; nulo si no hay con qué comparar. */
export function diferenciaEnPalabras({ real, normal, medida, unidad, porCada }: Rendimiento): string | null {
  if (real === null || normal === null) return null;
  const enPeso = medida === APROVECHADO;
  const cuanto = Math.abs(real - normal).toFixed(enPeso ? 1 : 2);
  if (Number(cuanto) === 0) return 'sin diferencia';
  const hacia = real > normal ? 'más' : 'menos';
  if (enPeso) return `${cuanto} ${unidadSegun(Number(cuanto), 'Punto')} ${hacia}`;
  return `usó ${cuanto} ${unidadSegun(Number(cuanto), unidad)} ${hacia} por ${enFrase(porCada!)}`;
}

/** Con qué se juzgó a quien no fijó su tolerancia; nulo si la fijó. */
export function notaDeFabrica({ puntos, porcentaje }: Tolerancias): string | null {
  const usadas = [
    ...(puntos === null ? [`${TOLERANCIAS_DE_FABRICA.puntos} puntos`] : []),
    ...(porcentaje === null ? [`${TOLERANCIAS_DE_FABRICA.porcentaje} %`] : []),
  ];
  if (!usadas.length) return null;
  return `Su empresa no fijó cuánta diferencia acepta; aquí se usó ${usadas.join(' y ')}.`;
}
