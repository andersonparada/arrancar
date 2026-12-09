import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { leerCampo } from './campos-del-formato';
import { fantasmaDelCampo, type Capa } from './capas-del-formato';
import { altoDelCampoMm, CLAVE_SEGUNDA_LINEA } from './limites-del-papel';
import { lugaresDelEditor } from './lugares-del-editor';

/** Dónde cae un lugar en el papel, ya con el desplazamiento de la calibración. */
export interface CajaDelLugar {
  clave: string;
  xMm: number;
  yMm: number;
  anchoMm: number;
  altoMm: number;
  /** `false`: el campo existe pero no se imprime. */
  visible: boolean;
}

/** La caja de un lugar, o `null` si el formato no lo usa. La segunda línea de las letras se imprime con el primer renglón. */
export function cajaDelLugar(formato: FormatoDeCheque, clave: string): CajaDelLugar | null {
  const campo = leerCampo(formato, clave);
  if (!campo) return null;
  const { desplazamiento } = formato;
  return {
    clave,
    xMm: campo.xMm + desplazamiento.xMm,
    yMm: campo.yMm + desplazamiento.yMm,
    anchoMm: campo.anchoMm,
    altoMm: altoDelCampoMm(formato, clave),
    visible: clave === CLAVE_SEGUNDA_LINEA ? formato.montoEnLetras.visible : campo.visible,
  };
}

/** Las cajas de todos los lugares usados, en el orden de la lista. */
export const cajasDelEditor = (formato: FormatoDeCheque): CajaDelLugar[] =>
  lugaresDelEditor(formato)
    .map((lugar) => cajaDelLugar(formato, lugar.clave))
    .filter((caja): caja is CajaDelLugar => caja !== null);

const posicionDe = (formato: FormatoDeCheque, clave: string) => {
  const campo = leerCampo(formato, clave);
  return campo ? { xMm: campo.xMm, yMm: campo.yMm, anchoMm: campo.anchoMm } : null;
};

/** Dónde estaba cada campo que se movió en la capa de abajo: el «fantasma» punteado. */
export function fantasmasDelEditor(formato: FormatoDeCheque, deAbajo: FormatoDeCheque | null): CajaDelLugar[] {
  if (!deAbajo) return [];
  return lugaresDelEditor(formato).flatMap((lugar) => {
    const fantasma = fantasmaDelCampo(posicionDe(formato, lugar.clave), posicionDe(deAbajo, lugar.clave));
    const caja = cajaDelLugar(deAbajo, lugar.clave);
    return fantasma && caja ? [caja] : [];
  });
}

/**
 * De qué capa sale la posición de un lugar: de la capa que se edita si se movió respecto de la de abajo, y si no, de la
 * base. (La chequera todavía no distingue cuenta de base: IC-19 le pasará sus capas ya resueltas.)
 */
export function capaDelLugar(
  capa: Capa,
  { formato, deAbajo }: { formato: FormatoDeCheque; deAbajo: FormatoDeCheque | null },
  clave: string,
): Capa {
  if (capa === 'base' || !deAbajo) return 'base';
  const movido = fantasmaDelCampo(posicionDe(formato, clave), posicionDe(deAbajo, clave)) !== null;
  return movido ? capa : 'base';
}
