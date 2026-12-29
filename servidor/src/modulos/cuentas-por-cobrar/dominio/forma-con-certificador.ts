import { FormaInvalida } from './forma-de-venta.js';

/** Los tipos de factura que puede emitir una forma con certificador. El recibo no es factura y las notas no son formas. */
export const TIPOS_DE_FACTURA_CON_CERTIFICADOR = [
  'FACT',
  'FCAM',
  'FPEQ',
  'FCAP',
  'FARP',
  'FCRP',
  'FPEC',
  'FCPC',
] as const;
export type TipoDeFacturaConCertificador = (typeof TIPOS_DE_FACTURA_CON_CERTIFICADOR)[number];

export interface DatosDeFormaConCertificador {
  nombre: string;
  conexionId: string;
  tipoDte: TipoDeFacturaConCertificador;
  localidadId: string;
  admiteCredito: boolean;
}

/** Aquí el nombre sí puede decir «factura»: lo es. @throws FormaInvalida */
export function formaConCertificadorValida(datos: DatosDeFormaConCertificador): DatosDeFormaConCertificador {
  const nombre = datos.nombre.trim();
  if (nombre.length < 1 || nombre.length > 80) throw new FormaInvalida('El nombre lleva de 1 a 80 caracteres.');
  if (!TIPOS_DE_FACTURA_CON_CERTIFICADOR.includes(datos.tipoDte)) {
    throw new FormaInvalida('Ese tipo de documento no se certifica desde una venta.');
  }
  return { ...datos, nombre };
}
