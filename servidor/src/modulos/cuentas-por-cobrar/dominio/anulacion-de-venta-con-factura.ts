import { AnulacionSoloDesdeElOrigen, VentaInvalida, VentaYaAnulada } from './errores-de-ventas.js';

/** Por qué se anula una venta con factura: la SAT la anuló (queda ocupada) o se escribió mal (queda libre). */
export const CAUSAS_DE_ANULACION_DE_FACTURA = ['fel_anulada_en_la_sat', 'error_de_captura'] as const;
export type CausaDeAnulacionDeFactura = (typeof CAUSAS_DE_ANULACION_DE_FACTURA)[number];

const LARGO_MAXIMO_DEL_MOTIVO = 300;
/** La certificación guarda el motivo de la SAT con menos espacio que la venta. */
const LARGO_MAXIMO_DEL_MOTIVO_EN_LA_SAT = 255;

export interface VentaPorRevisar {
  clase: 'formal' | 'control';
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  fecha: string;
}

export interface PedidoDeAnulacion {
  motivo: string;
  causa?: CausaDeAnulacionDeFactura | null | undefined;
  /** `AAAA-MM-DD`, el día en que la SAT la anuló. */
  fechaDeAnulacionSat?: string | null | undefined;
}

export type AnulacionDeFactura =
  { causa: 'error_de_captura'; fecha: null } | { causa: 'fel_anulada_en_la_sat'; fecha: string };

/**
 * Una venta que no se puede anular desde aquí, según su estado: la formal solo si su factura se transcribió.
 * @throws VentaYaAnulada o AnulacionSoloDesdeElOrigen
 */
export function exigirAnulable(venta: VentaPorRevisar): void {
  if (venta.estado === 'anulada') throw new VentaYaAnulada('La venta ya está anulada.');
  if (venta.clase === 'formal' && venta.estadoFiscal !== 'transcrito') {
    throw new AnulacionSoloDesdeElOrigen('Una venta formal se anula desde su documento, no desde aquí.');
  }
}

/** @throws VentaInvalida si el motivo está vacío o no cabe. */
export function motivoDeAnulacionDeVenta({ motivo, causa }: PedidoDeAnulacion): string {
  const texto = motivo.trim();
  const maximo = causa === 'fel_anulada_en_la_sat' ? LARGO_MAXIMO_DEL_MOTIVO_EN_LA_SAT : LARGO_MAXIMO_DEL_MOTIVO;
  if (!texto || texto.length > maximo) {
    throw new VentaInvalida(`Escriba el motivo de la anulación (hasta ${maximo} caracteres).`);
  }
  return texto;
}

function sinFactura({ causa, fechaDeAnulacionSat }: Omit<PedidoDeAnulacion, 'motivo'>): null {
  if (causa || fechaDeAnulacionSat) throw new VentaInvalida('Una venta de control no lleva causa de anulación.');
  return null;
}

/**
 * Qué se hará con la factura de la venta que se anula; nulo en una venta de control, que no la tiene.
 * @throws VentaInvalida si la causa o la fecha de la SAT faltan o sobran, o la fecha no es posible.
 */
export function anulacionDeLaFactura(
  venta: VentaPorRevisar,
  { causa, fechaDeAnulacionSat }: PedidoDeAnulacion,
  hoy: string,
): AnulacionDeFactura | null {
  if (venta.clase === 'control') return sinFactura({ causa, fechaDeAnulacionSat });
  if (!causa) throw new VentaInvalida('Diga si la SAT anuló la factura o si se escribió mal.');
  if (causa === 'error_de_captura') return { causa, fecha: null };
  if (!fechaDeAnulacionSat) throw new VentaInvalida('Escriba la fecha en que la SAT anuló la factura.');
  if (fechaDeAnulacionSat > hoy || fechaDeAnulacionSat < venta.fecha) {
    throw new VentaInvalida('La fecha de anulación va desde la emisión de la factura hasta hoy.');
  }
  return { causa, fecha: fechaDeAnulacionSat };
}
