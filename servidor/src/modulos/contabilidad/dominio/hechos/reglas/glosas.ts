/** Recorta un texto para que quepa en la glosa de una partida (hasta 500 caracteres). */
export function glosaDe(texto: string): string {
  const limpio = texto.trim();
  return limpio.length <= 500 ? limpio : `${limpio.slice(0, 497)}...`;
}

/** «A-123» o «123»: la serie y el número de un documento. */
export function numeroDeDocumento(serie: string | null, numero: string): string {
  return serie ? `${serie}-${numero}` : numero;
}
