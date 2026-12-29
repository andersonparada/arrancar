import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  FacturaObligaARetener,
  ReciboNoRespaldable,
  ReciboYaTieneFactura,
  TotalDistintoDelRecibo,
} from './errores-de-respaldo.js';
import type { DocumentoDeCompra, LineaDeDocumento } from './documento-de-compra.js';
import { ultimoPeriodoConCredito } from './periodo-del-libro.js';

/** Lo que se sabe de un recibo al querer anotarle su factura. */
export interface ReciboPorRespaldar {
  documento: DocumentoDeCompra;
  estado: 'vigente' | 'anulado';
  /** La factura vigente que ya lo respalda (su etiqueta), si hay. */
  facturaQueLoRespalda: string | null;
}

/** El primer problema de un recibo para anotarle una factura, o `null`. */
function problemaDe({ documento, estado }: ReciboPorRespaldar): string | null {
  if (documento.tipo !== 'recibo') return 'Solo se le anota la factura a un recibo.';
  if (estado !== 'vigente') return 'El recibo está anulado.';
  if (documento.moneda !== 'GTQ') return 'Los recibos en otra moneda todavía no se enlazan.';
  if (documento.lineas.some((linea) => linea.combustible || linea.idp > 0))
    return 'Los recibos de combustible todavía no se enlazan.';
  if (documento.lineas.some((linea) => linea.esActivoFijo))
    return 'Los recibos de activos fijos todavía no se enlazan.';
  return documento.retenciones.some((retencion) => retencion.monto > 0)
    ? 'Los recibos con retenciones todavía no se enlazan.'
    : null;
}

/** Por qué no se le puede anotar la factura, o `null` si sí se puede. */
export function problemaParaRecibirFactura(recibo: ReciboPorRespaldar): string | null {
  return recibo.facturaQueLoRespalda ? 'Ya tiene factura.' : problemaDe(recibo);
}

/** @throws ReciboYaTieneFactura, ReciboNoRespaldable si el recibo no admite su factura. */
export function exigirRecibible(recibo: ReciboPorRespaldar): void {
  if (recibo.facturaQueLoRespalda) throw new ReciboYaTieneFactura(recibo.facturaQueLoRespalda);
  const problema = problemaDe(recibo);
  if (problema) throw new ReciboNoRespaldable(problema);
}

/** @throws TotalDistintoDelRecibo, FacturaObligaARetener si la factura cambiaría lo que se paga. */
export function exigirMismaDeuda(recibo: DocumentoDeCompra, factura: DocumentoDeCompra): void {
  const { total } = factura.totales;
  if (total !== recibo.totales.total)
    throw new TotalDistintoDelRecibo(deCentavos(recibo.totales.total), deCentavos(total));
  if (factura.retenciones.some((retencion) => retencion.monto > 0)) throw new FacturaObligaARetener();
}

/** El IVA que se acredita de una línea: lo que deja de ser costo. */
export const rebajaDeLinea = (linea: Pick<LineaDeDocumento, 'iva' | 'ivaNoAcreditable'>): number =>
  linea.iva - linea.ivaNoAcreditable;

export const AVISO_DE_FACTURA_TARDIA =
  'La factura se emitió más de dos meses después de la compra. La SAT podría discutir el crédito: pregunte a su contador.';

/** El riesgo del art. 20 (se avisa, no se bloquea): la factura salió después de los meses del plazo desde la entrega. */
export function avisoDeFacturaTardia(fechaDelRecibo: string, fechaDeLaFactura: string): string[] {
  return `${fechaDeLaFactura.slice(0, 7)}-01` > ultimoPeriodoConCredito(fechaDelRecibo)
    ? [AVISO_DE_FACTURA_TARDIA]
    : [];
}
