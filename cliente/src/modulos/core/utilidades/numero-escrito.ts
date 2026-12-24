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
