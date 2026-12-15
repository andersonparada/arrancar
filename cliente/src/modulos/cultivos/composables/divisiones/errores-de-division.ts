/**
 * Al dividir solo se mandan las parcelas con cifra, así que el índice que el servidor da en `parcelas.K.campo` es el de
 * la lista enviada, no el de la pantalla. `enviadas` guarda, en orden, el índice de pantalla de cada parcela enviada.
 */
export function erroresEnPantalla(
  errores: Record<string, string>,
  enviadas: readonly number[],
): Record<string, string> {
  const traducidos: Record<string, string> = {};
  for (const [ruta, mensaje] of Object.entries(errores)) {
    const coincide = /^parcelas\.(\d+)\.(.+)$/.exec(ruta);
    const indice = coincide ? enviadas[Number(coincide[1])] : undefined;
    traducidos[coincide && indice !== undefined ? `parcelas.${indice}.${coincide[2]}` : ruta] = mensaje;
  }
  return traducidos;
}
