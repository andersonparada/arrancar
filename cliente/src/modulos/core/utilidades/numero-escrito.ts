/**
 * Lo escrito en un campo de número, como lo entregaba el `v-model` de Vue: el número, o el texto tal cual si todavía no
 * lo es (vacío, sobre todo).
 */
export const numeroEscrito = (texto: string): number | string => {
  const numero = Number.parseFloat(texto);
  return Number.isNaN(numero) ? texto : numero;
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
