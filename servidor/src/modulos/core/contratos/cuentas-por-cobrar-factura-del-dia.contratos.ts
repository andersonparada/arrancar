/**
 * La factura del día del pequeño contribuyente (D1-i): una sola factura a consumidor final que cubre las ventas pequeñas
 * sin factura de un día y de un establecimiento. Dinero en centavos.
 */

/** Límite técnico de las ventas que cubre una factura del día. */
export const MAXIMO_DE_VENTAS_DEL_DIA = 500;
/** Las que se pueden juntar en una factura que no es la del día. */
export const MAXIMO_DE_VENTAS_POR_LIGA = 50;

/** Una venta de ese día que puede entrar, de las cajas que el usuario ve. */
export interface VentaDelDia {
  ventaId: string;
  numero: string;
  cajaId: string;
  /** El neto de lo devuelto. */
  totalCentavos: number;
  caja: string;
  localidadId: string | null;
  /** Viene marcada; no la del cliente con NIT o CUI, que lleva su propia factura si la pidió. */
  marcada: boolean;
}

export interface CajaDelDia {
  cajaId: string;
  nombre: string;
  localidadId: string | null;
  /** Las que vienen marcadas y su suma. */
  cuantas: number;
  totalCentavos: number;
}

export interface LoDelDia {
  dia: string;
  /** Las que vienen marcadas, de todas las cajas. */
  cuantas: number;
  /** Nulo si hay cajas que el usuario no ve y no es justo el total de la factura. */
  totalCentavos: number | null;
  /** Entran, pero son de un cliente con NIT o CUI: vienen sin marcar. */
  sinMarcar: number;
  /** De Q50 o más (parámetro de ley): llevan su propia factura. */
  noEntran: number;
  /** El límite que rige ese día: desde ese monto, cada venta lleva su factura. */
  limiteCentavos: number;
  /** Cuántas de las marcadas son de cajas que el usuario no ve. */
  deOtraCaja: number;
  /** Solo las cajas que el usuario ve. */
  cajas: CajaDelDia[];
  /** Solo al pedir la lista para elegirlas. */
  ventas?: VentaDelDia[];
}

/** «Sí, es la factura del día». */
export interface PeticionDeFacturaDelDia {
  /** Por qué cubre varios días o no cuadra con las ventas. */
  motivo: string | null;
  /** El establecimiento de la factura, si lo dice. */
  localidadId: string | null;
}

export interface FacturaDelDiaPreparada {
  /** El primer y el último día de las ventas que cubre. */
  desde: string;
  hasta: string;
  motivo: string | null;
  /** Hay ventas pequeñas sin factura, de ese establecimiento, en cajas que quien registra no ve. */
  deOtraCaja?: { entreLasVentas: boolean; hastaLaFactura: boolean };
}
