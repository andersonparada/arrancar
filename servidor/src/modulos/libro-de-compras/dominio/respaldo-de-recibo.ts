import { montoLegible } from '../../core/compartido/dominio/monto-legible.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  FacturaObligaARetener,
  ReciboNoRespaldable,
  RecibosNoJuntables,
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
  const nombre = etiquetaDe(recibo.documento);
  if (recibo.facturaQueLoRespalda) throw new ReciboYaTieneFactura(nombre, recibo.facturaQueLoRespalda);
  const problema = problemaDe(recibo);
  if (problema)
    throw new ReciboNoRespaldable(`Recibo ${nombre}: ${problema.charAt(0).toLowerCase()}${problema.slice(1)}`);
}

/** Lo más que puede apartarse el total de la factura de la suma de sus recibos: redondeo (contador, 2026-12-29). */
export const TOLERANCIA_DE_REDONDEO_CENTAVOS = 100;

/**
 * La diferencia entre el total de la factura y la suma de sus recibos (positiva si la factura dice más), si es de
 * redondeo.
 * @throws TotalDistintoDelRecibo si pasa de la tolerancia.
 */
export function diferenciaDeRedondeo(totalesDeRecibos: readonly number[], totalDeLaFactura: number): number {
  const suma = totalesDeRecibos.reduce((acumulado, total) => acumulado + total, 0);
  const diferencia = totalDeLaFactura - suma;
  if (Math.abs(diferencia) <= TOLERANCIA_DE_REDONDEO_CENTAVOS) return diferencia;
  throw new TotalDistintoDelRecibo({
    recibos: deCentavos(suma),
    factura: deCentavos(totalDeLaFactura),
    diferencia: deCentavos(Math.abs(diferencia)),
    cuantos: totalesDeRecibos.length,
  });
}

/** Lo que se le dice a quien revisa antes de confirmar; sin diferencia, nada. */
export function avisoDeRedondeo(diferenciaCentavos: number): string[] {
  if (diferenciaCentavos === 0) return [];
  const sentido = diferenciaCentavos > 0 ? 'más' : 'menos';
  return [
    `La factura dice ${montoLegible(deCentavos(Math.abs(diferenciaCentavos)))} ${sentido} que los recibos. Se acepta como redondeo; lo que debe no cambia.`,
  ];
}

interface MontosDeLinea {
  total: number;
  exento: number;
  otrosImpuestos: number;
}

const gravadoDe = ({ total, exento, otrosImpuestos }: MontosDeLinea) => total - exento - otrosImpuestos;

const laMayor = <T extends MontosDeLinea>(lineas: readonly T[]) =>
  lineas.reduce((mayor, linea) => (linea.total > mayor.total ? linea : mayor));

/**
 * Las líneas de los recibos con la diferencia de redondeo sumada a la línea gravada mayor, para que la factura cuadre
 * con su total. Si ninguna gravada la admite, va a la mayor y a su parte exenta.
 */
export function lineasConElRedondeo<T extends MontosDeLinea>(lineas: readonly T[], diferenciaCentavos: number): T[] {
  if (diferenciaCentavos === 0) return [...lineas];
  const gravadas = lineas.filter((linea) => gravadoDe(linea) > Math.max(0, -diferenciaCentavos));
  const elegida = laMayor(gravadas.length > 0 ? gravadas : lineas);
  const exento = gravadas.length > 0 ? 0 : diferenciaCentavos;
  return lineas.map((linea) =>
    linea === elegida ? { ...linea, total: linea.total + diferenciaCentavos, exento: linea.exento + exento } : linea,
  );
}

/** @throws FacturaObligaARetener si la factura cambiaría lo que se paga. */
export function exigirSinRetenciones(factura: DocumentoDeCompra): void {
  if (factura.retenciones.some((retencion) => retencion.monto > 0)) throw new FacturaObligaARetener();
}

const etiquetaDe = ({ serie, numero }: DocumentoDeCompra) => (serie ? `${serie}-${numero}` : numero);

/**
 * Los recibos que van en una sola factura, del más antiguo al más nuevo: del mismo proveedor, del mismo tratamiento del
 * IVA y que quepan en un documento.
 * @throws RecibosNoJuntables si no pueden ir juntos.
 */
export function recibosEnOrden(recibos: readonly DocumentoDeCompra[], maximoDeLineas: number): DocumentoDeCompra[] {
  const [primero] = recibos;
  const otro = recibos.find((recibo) => recibo.proveedorId !== primero!.proveedorId);
  if (otro) throw new RecibosNoJuntables(`El recibo ${etiquetaDe(otro)} es de otro proveedor.`);
  if (new Set(recibos.map((recibo) => recibo.regimenIvaDeLaEmpresa === 'general')).size > 1)
    throw new RecibosNoJuntables('Estos recibos son de regímenes distintos. Avise a su contador.');
  const lineas = recibos.reduce((suma, recibo) => suma + recibo.lineas.length, 0);
  if (lineas > maximoDeLineas)
    throw new RecibosNoJuntables(`Juntos suman más de ${maximoDeLineas} líneas. Pida facturas por menos recibos.`);
  return [...recibos].sort(
    (a, b) => a.fechaEmision.localeCompare(b.fechaEmision) || etiquetaDe(a).localeCompare(etiquetaDe(b)),
  );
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
