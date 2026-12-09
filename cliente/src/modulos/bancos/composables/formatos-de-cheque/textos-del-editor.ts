import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import type { Capa } from './capas-del-formato';
import type { LadoDelPapel } from './limites-del-papel';
import { medidaDelCampo, type MedidaDelCampo } from './movimiento-de-campos';

/** Cómo se nombra cada capa en la leyenda y en los avisos (en texto: el color no es lo único que las distingue). */
export const NOMBRE_DE_CAPA: Record<Capa, string> = {
  base: 'Medida de la base de fábrica',
  cuenta: 'Ajustada por su cuenta',
  chequera: 'Ajuste fino de la chequera',
};

/** De qué capa es «el de abajo» del que se edita: a ella vuelve «Usar el de…». */
export const NOMBRE_DE_LA_CAPA_DE_ABAJO: Record<Capa, string> = {
  base: '',
  cuenta: 'la base',
  chequera: 'la cuenta',
};

export const NOMBRE_DE_MEDIDA: Record<MedidaDelCampo, string> = {
  xMm: 'Desde la izquierda',
  yMm: 'Desde arriba',
  anchoMm: 'Ancho',
  tamanoPt: 'Letra',
};

export const UNIDAD_DE_MEDIDA: Record<MedidaDelCampo, string> = { xMm: 'mm', yMm: 'mm', anchoMm: 'mm', tamanoPt: 'pt' };

const NOMBRE_DE_LADO: Record<LadoDelPapel, string> = {
  izquierda: 'la izquierda',
  derecha: 'la derecha',
  arriba: 'arriba',
  abajo: 'abajo',
};

/** «Se sale del papel por la derecha y abajo.» */
export function textoDeFueraDelPapel(lados: LadoDelPapel[]): string {
  const nombres = lados.map((lado) => NOMBRE_DE_LADO[lado]);
  return `Se sale del papel por ${nombres.join(' y ')}.`;
}

/** Lo que lee el lector de pantalla al cambiar el ancho: «Beneficiario: 105.5 mm de ancho». */
export function anuncioDeAncho(etiqueta: string, formato: FormatoDeCheque, clave: string): string {
  const ancho = medidaDelCampo(formato, clave, 'anchoMm');
  return ancho === undefined ? `${etiqueta}: no se imprime` : `${etiqueta}: ${ancho} mm de ancho`;
}

/** Si el movimiento no cambió nada, el campo ya estaba en el borde del papel (o en el ancho mínimo). */
export const conAvisoDeBorde = (texto: string, cambio: boolean): string =>
  cambio ? texto : `${texto}, en el límite del papel`;

/**
 * Cómo se dibuja un marco según la capa de donde sale su posición. Además del color cambia el grosor del borde, y la
 * leyenda lo dice en texto, para que no dependa solo del color.
 */
export const CLASES_DE_CAPA: Record<Capa, string> = {
  base: 'border border-tierra-500 bg-tierra-200/70 text-tierra-900',
  cuenta: 'border-2 border-campo-700 bg-campo-200/70 text-campo-900',
  chequera: 'border-[3px] border-trigo-600 bg-trigo-200/70 text-tierra-900',
};

export const CLASES_DE_FUERA_DEL_PAPEL = 'border-2 border-red-600 bg-red-100/80 text-red-900';

/** El texto de «Usar el de la base»: con el valor de abajo para que se vea a qué vuelve. */
export function textoDeUsarElDeAbajo(capa: Capa, valor: number | undefined, unidad: string): string {
  const abajo = NOMBRE_DE_LA_CAPA_DE_ABAJO[capa];
  return valor === undefined ? `Usar el de ${abajo}` : `Usar el de ${abajo} (${valor} ${unidad})`;
}
