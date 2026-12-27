import { ResolucionInvalida } from './errores-de-embargo.js';

/** El documento que respalda lo que se corrige o se devuelve sin resolución. @throws ResolucionInvalida */
export function documentoValido(texto: string): string {
  const documento = texto.trim();
  if (documento.length < 3 || documento.length > 150) {
    throw new ResolucionInvalida('Escriba el documento que lo respalda (de 3 a 150 caracteres).');
  }
  return documento;
}
