/** La pregunta antes de registrar; con un tipo que no es del régimen, decir que no es «corregirlo». */
export function preguntaDeRegistro(
  pregunta: { titulo: string; mensaje: string },
  tipoDte: string,
  aviso: string | null,
) {
  if (!aviso) return { ...pregunta, textoConfirmar: 'Registrar' };
  return {
    titulo: 'El tipo de factura no es el de su régimen',
    mensaje: `${aviso} ${pregunta.mensaje}`,
    textoConfirmar: `La factura dice ${tipoDte}: registrarla así`,
    textoCancelar: 'Corregir el tipo',
  };
}
