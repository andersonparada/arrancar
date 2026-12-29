import type { DocumentoPorPagar } from './documento-por-pagar.js';
import { TIPOS_DE_FACTURA } from './tipos-de-documento.js';

const FACTURAS: readonly string[] = TIPOS_DE_FACTURA;

/**
 * Compensar también es pagar: si la empresa es agente de retención y la factura no trae ninguna, puede que falte
 * retenerle. Un saldo inicial ya viene neto y un recibo no lleva retención.
 */
export const puedeFaltarLaRetencion = (
  documento: Pick<DocumentoPorPagar, 'origen' | 'tipo' | 'retencionesCentavos'>,
  empresaRetiene: boolean,
): boolean =>
  empresaRetiene &&
  documento.origen === 'libro_de_compras' &&
  FACTURAS.includes(documento.tipo) &&
  documento.retencionesCentavos === 0;
