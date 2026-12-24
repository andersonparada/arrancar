/** Una cifra como se escribe en Guatemala: con «Q» delante y la coma cada tres cifras, si se quiere. */
const CON_ADORNOS = /^\s*(-?)\s*(?:Q\s*)?(-?)((?:[1-9]\d{0,2}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)\s*$/i;

const NUMERO_LIMPIO = /^-?(\d+(\.\d*)?|\.\d+)$/;

/**
 * Lo escrito sin la «Q», los espacios ni las comas de miles BIEN puestas («Q 1,000.00» es «1000.00»). Lo demás queda
 * igual: una coma mal puesta («1,5», «1,00», «10,00.5») no se adivina, y la validación la rechaza.
 */
export function sinMiles(escrito: string): string {
  const partes = CON_ADORNOS.exec(escrito);
  if (!partes || (partes[1] && partes[2])) return escrito;
  return `${partes[1] || partes[2]}${partes[3]!.replaceAll(',', '')}`;
}

export const COMA_MAL_PUESTA =
  'Use el punto para los decimales; la coma solo separa miles, cada tres cifras: 1,000.50 o 1000.50.';
export const NO_ES_UN_NUMERO = 'Escriba solo el número, con punto para los decimales: 1000.50.';

/** Qué decirle a quien escribió algo que no se puede leer como número; `null` si está vacío o se entiende. */
export function errorDeNumeroEscrito(escrito: string | number | null | undefined): string | null {
  const texto = String(escrito ?? '').trim();
  if (texto === '' || NUMERO_LIMPIO.test(sinMiles(texto))) return null;
  return texto.includes(',') ? COMA_MAL_PUESTA : NO_ES_UN_NUMERO;
}

/** El número que declara un formulario, o el texto tal cual si todavía no lo es (vacío o mal escrito). */
export const numeroEscrito = (texto: string): number | string => {
  const limpio = sinMiles(texto).trim();
  return NUMERO_LIMPIO.test(limpio) ? Number(limpio) : texto;
};

/**
 * El texto que se muestra para un valor numérico: lo último escrito mientras valga lo mismo (para no borrar el cero
 * de «1.50» mientras se teclea), o el valor si lo cambió el formulario.
 */
export const textoDelNumero = (valor: number | string | null | undefined, escrito: string): string =>
  String(numeroEscrito(escrito)) === String(valor) ? escrito : String(valor ?? '');

/**
 * Lo escrito en un campo de número como el TEXTO que entiende cualquier validación: con el cero antes del punto («.5»
 * es «0.5») y sin ceros decimales de sobra («1.500» es «1.5»). Lo que no es un número así escrito queda igual.
 */
export const textoNormalizado = (escrito: string): string => {
  const partes = /^(-?)(\d*)(?:\.(\d*?)0*)?$/.exec(escrito);
  if (!partes || !/\d/.test(escrito)) return escrito;
  const [, signo, entera, fraccion] = partes;
  return `${signo}${entera || '0'}${fraccion ? `.${fraccion}` : ''}`;
};

/**
 * El cero que falta antes del punto o la coma («.5» es «0.5»), sin tocar nada más: ninguna validación entiende un número
 * que empieza en el punto.
 */
export const conCeroAntesDelPunto = (escrito: string): string => escrito.replace(/^(\s*-?)([.,]\d)/, '$10$2');

/** El texto de la casilla: lo tecleado mientras sea lo que se entregó, o el valor si lo cambió el formulario. */
export const textoDeLaCasilla = (
  valor: string | null | undefined,
  { escrito, entrega }: { escrito: string; entrega: (texto: string) => string },
): string => (entrega(escrito) === valor ? escrito : (valor ?? ''));
