import { LineaDescartada, LineaNoRecibible, LineaSobrerrecibida } from './errores-de-recepcion.js';

/**
 * Una línea del Libro de compras vista desde Inventarios: lo que costó y lo que ya se le aplicó. En una factura,
 * `aplicadoCentavos` es lo recibido (Σ de las entradas vigentes); en una nota de crédito, lo que sus devoluciones y
 * rebajas vigentes le han restado al costo (siempre en positivo).
 */
export interface LineaDeCompra {
  lineaId: string;
  documentoId: string;
  /** Familia del documento (`factura`, `nota_de_credito`…): es del libro, aquí solo se compara. */
  tipoDeDocumento: string;
  documentoVigente: boolean;
  /** La factura que corrige una nota (del libro); nulo en las demás. */
  documentoAfectadoId: string | null;
  /** La factura del sistema anterior que corrige una nota (esta o `documentoAfectadoId`). */
  facturaAnteriorId?: string | null;
  /** Solo en una nota: su factura está en el saldo inicial (es del sistema anterior o se descartó por eso). */
  facturaEnSaldos?: boolean;
  /** Serie y número del documento: `A-1024`. */
  documento: string;
  numeroDeLinea: number;
  fechaEmision: string;
  esInventario: boolean;
  /** Si su costo está en el puente de compras de inventario y con qué concepto se registró (para contabilizar). */
  enPuente?: boolean;
  conceptoId?: string;
  descripcion?: string | null;
  /** En una nota, la emisión de la factura del libro que corrige. */
  emisionDeLaFacturaAfectada?: string | null;
  /** `total − iva + iva no acreditable`, siempre positivo. */
  costoCentavos: bigint;
  /** La parte de `costoCentavos` que es IVA no acreditable. */
  ivaNoAcreditableCentavos?: bigint;
  aplicadoCentavos: bigint;
  /** Lo descartado como resto que nunca llegó (INV-5f). */
  restoCentavos?: bigint;
  descartada: boolean;
}

export const esNotaDeCredito = (linea: Pick<LineaDeCompra, 'tipoDeDocumento'>): boolean =>
  linea.tipoDeDocumento === 'nota_de_credito';

/** «Compra anterior»: emitida antes del inicio de la empresa; sin fecha de inicio, ninguna lo es. */
export const esCompraAnterior = (linea: Pick<LineaDeCompra, 'fechaEmision'>, fechaDeInicio: string | null): boolean =>
  fechaDeInicio !== null && linea.fechaEmision < fechaDeInicio;

export const AVISO_DE_NOTA_SIN_MARCA =
  'Esta nota de crédito rebajó el gasto, no el inventario. Puede guardar la devolución; si es de mercadería, avise a su contador para que revise la cuenta';

/**
 * La nota se registró sin la marca (abonó el gasto) y la factura que corrige sí fue al puente, o no se conoce su línea:
 * las cuentas no cuadran. Si las dos fueron a gasto, cuadran.
 */
export function notaSinMarcaDescuadra(
  nota: Pick<LineaDeCompra, 'enPuente'>,
  lineasDeLaFactura: readonly (Pick<LineaDeCompra, 'enPuente'> | undefined)[],
): boolean {
  return !nota.enPuente && lineasDeLaFactura.some((linea) => !linea || linea.enPuente);
}

/** Lo que ya salió de lo pendiente: lo aplicado más lo descartado como resto. El siguiente tramo empieza ahí. */
export const consumidoDeLinea = (linea: Pick<LineaDeCompra, 'aplicadoCentavos' | 'restoCentavos'>): bigint =>
  linea.aplicadoCentavos + (linea.restoCentavos ?? 0n);

/** Lo que falta por aplicar a la línea. */
export const pendienteDeLinea = (linea: LineaDeCompra): bigint => linea.costoCentavos - consumidoDeLinea(linea);

/** El IVA no acreditable que le toca a lo aplicado hasta `aplicado`, redondeado. */
function ivaHasta({ costoCentavos, ivaNoAcreditableCentavos = 0n }: LineaConIva, aplicado: bigint): bigint {
  if (costoCentavos <= 0n) return 0n;
  const tope = aplicado < costoCentavos ? aplicado : costoCentavos;
  return (ivaNoAcreditableCentavos * tope * 2n + costoCentavos) / (costoCentavos * 2n);
}

type LineaConIva = Pick<LineaDeCompra, 'costoCentavos' | 'ivaNoAcreditableCentavos'>;

/**
 * El IVA no acreditable que lleva un tramo de la línea (`monto` después de lo ya aplicado, `desde`), repartido por
 * acumulado para que la suma de los tramos cierre al centavo.
 */
export function ivaNoAcreditableDelTramo(linea: LineaConIva, tramo: { desde: bigint; monto: bigint }): bigint {
  return ivaHasta(linea, tramo.desde + tramo.monto) - ivaHasta(linea, tramo.desde);
}

/**
 * Una línea se recibe si es de un documento vigente que no es nota de crédito, está marcada como inventario y no se
 * descartó de la bandeja.
 * @throws LineaNoRecibible si el documento está anulado, es una nota de crédito o la línea no es de inventario.
 * @throws LineaDescartada si se descartó.
 */
export function exigirRecibible(linea: LineaDeCompra): void {
  if (!linea.documentoVigente) throw new LineaNoRecibible('El documento de la línea está anulado en el libro.');
  if (esNotaDeCredito(linea))
    throw new LineaNoRecibible('Una nota de crédito se aplica con una devolución o una rebaja.');
  if (linea.descartada) throw new LineaDescartada();
  if (!linea.esInventario) throw new LineaNoRecibible('La línea no está marcada como inventario en el libro.');
}

/** @throws LineaNoRecibible si no es la línea de una nota vigente; LineaDescartada si se descartó. */
export function exigirNotaVigente(linea: LineaDeCompra): void {
  if (!linea.documentoVigente) throw new LineaNoRecibible('La nota de crédito está anulada en el libro.');
  if (!esNotaDeCredito(linea)) throw new LineaNoRecibible('La línea no es de una nota de crédito.');
  if (linea.descartada) throw new LineaDescartada();
}

/**
 * Una nota de crédito se aplica a lo recibido aquí si es de un documento vigente y corrige una factura del libro.
 * @throws LineaNoRecibible si no es una nota vigente de una factura del libro.
 * @throws LineaDescartada si se descartó.
 */
export function exigirNotaAplicable(linea: LineaDeCompra): void {
  exigirNotaVigente(linea);
  if (linea.documentoAfectadoId === null)
    throw new LineaNoRecibible('La línea no es de una nota de crédito de una factura del libro.');
}

/**
 * A la mercadería del saldo inicial se le aplica la nota de una factura del sistema anterior, o de una descartada porque
 * ya estaba en los saldos iniciales (INV-5e).
 * @throws LineaNoRecibible si la factura de la nota no está en el saldo inicial.
 */
export function exigirNotaSobreSaldos(linea: LineaDeCompra): void {
  exigirNotaVigente(linea);
  if (!linea.facturaEnSaldos)
    throw new LineaNoRecibible(
      'La factura de esta nota no está en el saldo inicial: descártela primero con «Ya está en los saldos iniciales».',
    );
}

/**
 * La regla de la línea: lo aplicado más lo nuevo no pasa de su costo.
 * @throws LineaSobrerrecibida con lo que falta.
 */
export function exigirCapacidadDeLinea(linea: LineaDeCompra, nuevoCentavos: bigint): void {
  if (nuevoCentavos > pendienteDeLinea(linea)) throw new LineaSobrerrecibida(pendienteDeLinea(linea));
}
