import type { DocumentoParaDestino } from '../../../core/contratos/libro-de-compras.contratos.js';
import { MonedaDistintaEnLaAplicacion } from '../../dominio/errores-de-moneda.js';
import { MONEDA_DE_LIBROS } from '../../dominio/conversion-de-moneda.js';
import type { DocumentoPorPagar } from '../../dominio/documento-por-pagar.js';
import type { DocumentoNuevo } from '../puertos/puertos-de-documentos.js';

/** La factura a la que apunta la nota que se recibe. */
export interface FacturaDeLaNota {
  /** El id de aquí de la factura (del libro o saldo inicial); `null` si no hay. */
  documentoAfectadoId: string | null;
  /** El saldo inicial bloqueado, en las notas sobre una factura del sistema anterior que sí está cargada. */
  saldoInicial: DocumentoPorPagar | null;
  sistemaAnterior: boolean;
}

/**
 * La deuda va en la moneda del documento y al lado su equivalente fiscal en quetzales: la orden trae los montos de
 * siempre en quetzales y, si la factura es en otra moneda, los suyos en ella (§9.1 del diseño de Multimoneda).
 */
function montosDeLaOrden(documento: DocumentoParaDestino) {
  const moneda = documento.moneda ?? MONEDA_DE_LIBROS;
  return {
    moneda,
    tipoDeCambio: documento.tipoDeCambio ?? '1',
    fechaDelTipoDeCambio: documento.fechaDelTipoDeCambio ?? null,
    totalCentavos: documento.totalEnMonedaCentavos ?? documento.totalCentavos,
    retencionesCentavos: documento.retencionesEnMonedaCentavos ?? documento.retencionesCentavos,
    totalEnQuetzalesCentavos: documento.totalCentavos,
    retencionesEnQuetzalesCentavos: documento.retencionesCentavos,
  };
}

/** Lo que de la orden se guarda tal cual en el documento nuevo. */
export function datosPropiosDe(
  documento: DocumentoParaDestino,
  factura: FacturaDeLaNota,
): Omit<DocumentoNuevo, 'serie' | 'numero' | 'vencimiento'> {
  return {
    documentoId: documento.documentoId,
    tipo: documento.tipo,
    proveedorId: documento.proveedorId,
    documentoAfectadoId: factura.documentoAfectadoId,
    facturaDelSistemaAnterior: factura.sistemaAnterior,
    fechaEmision: documento.fechaEmision,
    ...montosDeLaOrden(documento),
    tieneActivoFijo: documento.tieneActivoFijo,
  };
}

/**
 * Una nota sobre una factura del sistema anterior que sí está cargada va en su misma moneda (PU-14: esas notas solo
 * existen en quetzales, así que un saldo inicial en otra moneda no las admite).
 * @throws MonedaDistintaEnLaAplicacion
 */
export function exigirMismaMonedaQueElSaldoInicial(
  documento: DocumentoParaDestino,
  saldoInicial: DocumentoPorPagar | null,
): void {
  const moneda = documento.moneda ?? MONEDA_DE_LIBROS;
  if (saldoInicial && saldoInicial.moneda !== moneda)
    throw new MonedaDistintaEnLaAplicacion(moneda, saldoInicial.moneda);
}
