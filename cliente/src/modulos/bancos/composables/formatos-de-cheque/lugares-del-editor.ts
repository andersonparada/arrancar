import type { Alineacion, FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { copiaDelFormato } from './ajustes-de-formato';
import { entradasDelFormato, leerCampo, ponerCampo, ponerSegundoRenglon } from './campos-del-formato';
import { CLAVE_SEGUNDA_LINEA } from './limites-del-papel';

/** Un lugar del papel que el editor muestra y deja mover, en el orden de la lista (el mismo del `Tab`). */
export interface LugarDelEditor {
  clave: string;
  etiqueta: string;
  grupo: 'fecha' | 'cheque' | 'leyendas' | 'talon';
  /** Está en el formato (los opcionales sin usar se ven en la lista, no en el papel). */
  usado: boolean;
  /** Se puede dejar de usar. */
  opcional: boolean;
  /** Admite elegir cómo se alinea el texto. */
  conAlineacion: boolean;
  /** Es una leyenda que el formulario puede traer ya impresa. */
  conPreimpreso: boolean;
  /** Tiene «Se imprime» y letra propia (la segunda línea de las letras usa las del primer renglón). */
  conLetra: boolean;
}

const ETIQUETA_SEGUNDA_LINEA = 'Monto en letras (segundo renglón)';

/**
 * Los lugares del formato en el orden en que se recorren con `Tab` y se eligen en el selector del celular: fecha,
 * beneficiario y montos (con el segundo renglón de las letras después del primero), leyendas y talón.
 */
export function lugaresDelEditor(formato: FormatoDeCheque): LugarDelEditor[] {
  return entradasDelFormato(formato).flatMap((entrada): LugarDelEditor[] => {
    const principal = { ...entrada, usado: leerCampo(formato, entrada.clave) !== null, conLetra: true };
    if (entrada.clave !== 'montoEnLetras') return [principal];
    const segunda: LugarDelEditor = {
      clave: CLAVE_SEGUNDA_LINEA,
      etiqueta: ETIQUETA_SEGUNDA_LINEA,
      grupo: 'cheque',
      usado: formato.montoEnLetras.segundaLinea !== null,
      opcional: true,
      conAlineacion: false,
      conPreimpreso: false,
      conLetra: false,
    };
    return [principal, segunda];
  });
}

/** Una copia del formato donde el lugar opcional empieza o deja de usarse. */
export function conLugarUsado(formato: FormatoDeCheque, clave: string, usar: boolean): FormatoDeCheque {
  const copia = copiaDelFormato(formato);
  if (clave === CLAVE_SEGUNDA_LINEA) ponerSegundoRenglon(copia, usar);
  else ponerCampo(copia, clave, usar);
  return copia;
}

export interface PropiedadesDelCampo {
  visible: boolean;
  alineacion: Alineacion;
  preimpreso: boolean;
}

/** Una copia del formato con «Se imprime», la alineación o «Ya viene impreso» del campo cambiados. */
export function conPropiedad(
  formato: FormatoDeCheque,
  clave: string,
  cambios: Partial<PropiedadesDelCampo>,
): FormatoDeCheque {
  if (!leerCampo(formato, clave)) return formato;
  const copia = copiaDelFormato(formato);
  Object.assign(leerCampo(copia, clave) as object, cambios);
  return copia;
}
