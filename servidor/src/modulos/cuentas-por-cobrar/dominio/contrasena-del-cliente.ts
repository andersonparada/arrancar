import type { DocumentoPorCobrar } from './documento-por-cobrar.js';
import { ContrasenaInvalida } from './errores.js';

const LARGO_MAXIMO = 60;

/** Cuántas facturas cubre una contraseña en una sola petición. */
export const MAXIMO_DE_DOCUMENTOS_POR_CONTRASENA = 100;

/** Lo que el cliente entrega al recibir la factura (VC-P16): número, fecha y, si la dice, cuándo pagará. */
export interface ContrasenaDelCliente {
  numero: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  fechaProbableDePago: string | null;
}

/**
 * La contraseña ya limpia (sin espacios en las puntas) y validada contra los documentos que cubre.
 * @throws ContrasenaInvalida si el número está vacío o es largo, la fecha es anterior a una emisión o la fecha probable
 * de pago es anterior a la de la contraseña.
 */
export function validarContrasena(
  contrasena: ContrasenaDelCliente,
  documentos: readonly Pick<DocumentoPorCobrar, 'fechaEmision'>[],
): ContrasenaDelCliente {
  const numero = contrasena.numero.trim();
  if (numero.length < 1 || numero.length > LARGO_MAXIMO) {
    throw new ContrasenaInvalida(`El número de la contraseña va de 1 a ${LARGO_MAXIMO} caracteres.`);
  }
  if (documentos.some((documento) => contrasena.fecha < documento.fechaEmision)) {
    throw new ContrasenaInvalida('La fecha de la contraseña no puede ser anterior a la emisión del documento.');
  }
  if (contrasena.fechaProbableDePago !== null && contrasena.fechaProbableDePago < contrasena.fecha) {
    throw new ContrasenaInvalida('La fecha probable de pago no puede ser anterior a la de la contraseña.');
  }
  return { ...contrasena, numero };
}
