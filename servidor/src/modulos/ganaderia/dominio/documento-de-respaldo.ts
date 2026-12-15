import { DocumentoDeRespaldoInvalido } from './errores-de-salidas.js';
import type { ClaseDeDocumento } from './tipos-de-salida.js';

/** Quién es el dueño del documento: una baja, una compra, una venta o un traslado (exactamente uno). */
export type DuenoDeDocumento =
  | { tipo: 'baja'; id: string }
  | { tipo: 'compra'; id: string }
  | { tipo: 'venta'; id: string }
  | { tipo: 'traslado'; id: string };

/** Lo que se sabe del papel: su clase, su número, su fecha y quién lo emitió (el archivo llega con GAN-AR). */
export interface DatosDeDocumento {
  clase: ClaseDeDocumento;
  numero: string;
  fecha: string;
  emitidoPor: string;
}

const dentro = (texto: string, maximo: number): boolean => texto.length >= 1 && texto.length <= maximo;

/**
 * El documento lleva número (hasta 60 caracteres) y emisor (hasta 120), sin espacios a los lados.
 * @throws DocumentoDeRespaldoInvalido si no los cumple.
 */
export function exigirDocumentoValido(datos: DatosDeDocumento): void {
  const { numero, emitidoPor } = datos;
  if (!dentro(numero, 60) || numero !== numero.trim())
    throw new DocumentoDeRespaldoInvalido('El número del documento lleva de 1 a 60 caracteres.');
  if (!dentro(emitidoPor, 120) || emitidoPor !== emitidoPor.trim())
    throw new DocumentoDeRespaldoInvalido('Quien emitió el documento lleva de 1 a 120 caracteres.');
}
