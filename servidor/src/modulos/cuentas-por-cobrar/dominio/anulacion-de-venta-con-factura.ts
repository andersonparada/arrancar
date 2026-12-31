import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { destinoCompleto, devuelveAlKardex, type MercaderiaDeAnulacion } from './descarga-de-venta.js';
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
  | { causa: 'error_de_captura'; fecha: null }
  | { causa: 'fel_anulada_en_la_sat'; fecha: string }
  /** La SAT la rechazó: no hay nada que anular ante ella. */
  | { causa: 'rechazada_por_la_sat'; fecha: string };

export class CancelacionSinLaMercaderia extends ReglaDeNegocioInfringida {
  readonly codigo = 'cancelacion_exige_la_mercaderia';

  constructor() {
    super('Para anular una venta sin certificar tiene que volver toda la mercadería: lo que no vuelva se factura.');
  }
}

/** Se vende con el certificador de la empresa y todavía no tiene factura: se anula sin ella. */
export const estaSinCertificar = ({ clase, estadoFiscal }: Pick<VentaPorRevisar, 'clase' | 'estadoFiscal'>) =>
  clase === 'formal' && (estadoFiscal === 'por_certificar' || estadoFiscal === 'rechazado');

/** Su factura la emitió el certificador y sigue vigente: anularla se pide y se espera a la SAT. */
export const esCertificadaPorElCertificador = ({ clase, estado, estadoFiscal }: Omit<VentaPorRevisar, 'fecha'>) =>
  clase === 'formal' && estado === 'vigente' && estadoFiscal === 'certificado';

/**
 * Sin factura, lo que no volvió sigue siendo una venta: ni merma ni salida especial la cancelan (contador, C5). La
 * respuesta que falta la pide la reversión del inventario.
 * @throws CancelacionSinLaMercaderia
 */
export function exigirLaMercaderiaDeVuelta(mercaderia: MercaderiaDeAnulacion | null | undefined): void {
  const destino = destinoCompleto(mercaderia ?? null);
  if (destino && !devuelveAlKardex(destino)) throw new CancelacionSinLaMercaderia();
}

/**
 * Una venta que no se puede anular desde aquí, según su estado: la formal solo si su factura se transcribió o si
 * todavía no tiene.
 * @throws VentaYaAnulada o AnulacionSoloDesdeElOrigen
 */
export function exigirAnulable(venta: VentaPorRevisar): void {
  if (venta.estado === 'anulada') throw new VentaYaAnulada('La venta ya está anulada.');
  if (venta.clase === 'formal' && venta.estadoFiscal !== 'transcrito' && !estaSinCertificar(venta)) {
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

function sinFactura({ causa, fechaDeAnulacionSat }: Omit<PedidoDeAnulacion, 'motivo'>, que: string): null {
  if (causa || fechaDeAnulacionSat) throw new VentaInvalida(`${que} no lleva causa de anulación.`);
  return null;
}

/**
 * Qué se hará con la factura de la venta que se anula; nulo en una venta de control o sin certificar, que no la tienen.
 * @throws VentaInvalida si la causa o la fecha de la SAT faltan o sobran, o la fecha no es posible.
 */
export function anulacionDeLaFactura(
  venta: VentaPorRevisar,
  { causa, fechaDeAnulacionSat }: PedidoDeAnulacion,
  hoy: string,
): AnulacionDeFactura | null {
  if (venta.clase === 'control') return sinFactura({ causa, fechaDeAnulacionSat }, 'Una venta de control');
  if (estaSinCertificar(venta)) return sinFactura({ causa, fechaDeAnulacionSat }, 'Una venta sin factura todavía');
  if (!causa) throw new VentaInvalida('Diga si la SAT anuló la factura o si se escribió mal.');
  if (causa === 'error_de_captura') return { causa, fecha: null };
  if (!fechaDeAnulacionSat) throw new VentaInvalida('Escriba la fecha en que la SAT anuló la factura.');
  if (fechaDeAnulacionSat > hoy || fechaDeAnulacionSat < venta.fecha) {
    throw new VentaInvalida('La fecha de anulación va desde la emisión de la factura hasta hoy.');
  }
  return { causa, fecha: fechaDeAnulacionSat };
}
