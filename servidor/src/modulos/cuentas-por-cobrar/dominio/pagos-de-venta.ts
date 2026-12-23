import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { PagoNoCuadra, VentaInvalida } from './errores-de-ventas.js';
import { montoEnCentavos } from './importes-de-venta.js';
import type { PropiedadesDeMedioDePago } from './medio-de-pago.js';

/** Lo que se pide de un pago: el medio, cuánto cubre y, en efectivo, cuánto entregó el cliente. */
export interface PagoPedido {
  medioId: string;
  monto: string;
  recibido: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
}

/** Un pago ya revisado, con el vuelto calculado por el servidor. */
export interface PagoCalculado {
  medioId: string;
  monto: string;
  recibido: string | null;
  vuelto: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
}

const LARGO_MAXIMO = 60;

function textoOpcional(texto: string | null, campo: string): string | null {
  const limpio = texto?.trim() ?? '';
  if (limpio.length > LARGO_MAXIMO) throw new VentaInvalida(`"${campo}" lleva hasta ${LARGO_MAXIMO} caracteres.`);
  return limpio || null;
}

/** Referencia y banco: con un medio que pide referencia, la referencia es obligatoria; un cheque, además, lleva el banco (§24.10-A4). */
function datosDeReferencia(pedido: PagoPedido, medio: PropiedadesDeMedioDePago) {
  const referencia = textoOpcional(pedido.referencia, 'Referencia');
  const bancoDelCheque = textoOpcional(pedido.bancoDelCheque, 'Banco del cheque');
  if (medio.pideReferencia && !referencia) throw new VentaInvalida(`El medio «${medio.nombre}» pide su referencia.`);
  if (medio.claveDeSistema === 'cheque' && !bancoDelCheque) throw new VentaInvalida('Un cheque lleva el banco.');
  if (medio.claveDeSistema !== 'cheque' && bancoDelCheque) throw new VentaInvalida('Solo un cheque lleva banco.');
  return { referencia, bancoDelCheque };
}

/** Lo entregado en efectivo y el vuelto; solo el efectivo se recibe de más. */
function efectivoRecibido(pedido: PagoPedido, medio: PropiedadesDeMedioDePago, montoEnCents: number) {
  if (pedido.recibido === null) return { recibido: null, vuelto: null };
  if (!medio.esEfectivo) throw new VentaInvalida('Solo el efectivo lleva "recibido" y vuelto.');
  const recibido = montoEnCentavos(pedido.recibido, 'Recibido');
  if (recibido < montoEnCents) throw new VentaInvalida('Lo recibido no alcanza para el monto del pago.');
  return { recibido: deCentavos(recibido), vuelto: deCentavos(recibido - montoEnCents) };
}

/**
 * Revisa cada pago: medio activo con sus datos y monto mayor que cero.
 * @throws VentaInvalida si un pago no cumple sus reglas.
 */
export function revisarCadaPago(
  pagos: readonly PagoPedido[],
  medios: ReadonlyMap<string, PropiedadesDeMedioDePago>,
): PagoCalculado[] {
  return pagos.map((pedido) => {
    const medio = medios.get(pedido.medioId);
    if (!medio?.activo) throw new VentaInvalida('Un medio de pago no existe o está inactivo.');
    const monto = montoEnCentavos(pedido.monto, 'Monto');
    if (monto <= 0) throw new VentaInvalida('Cada pago es mayor que cero.');
    return {
      medioId: pedido.medioId,
      monto: deCentavos(monto),
      ...efectivoRecibido(pedido, medio, monto),
      ...datosDeReferencia(pedido, medio),
    };
  });
}

/** Lo que suman los pagos revisados, en centavos. */
export const sumaDePagos = (pagos: readonly Pick<PagoCalculado, 'monto'>[]): number =>
  pagos.reduce((suma, pago) => suma + montoEnCentavos(pago.monto, 'Monto'), 0);

/**
 * Revisa los pagos de una venta de contado: cada medio activo con sus datos, y la suma exactamente igual al total.
 * @throws VentaInvalida si un pago no cumple sus reglas, o PagoNoCuadra si la suma no es el total.
 */
export function revisarPagos(
  { totalEnCentavos, pagos }: { totalEnCentavos: number; pagos: readonly PagoPedido[] },
  medios: ReadonlyMap<string, PropiedadesDeMedioDePago>,
): PagoCalculado[] {
  if (pagos.length === 0) throw new PagoNoCuadra('Una venta de contado lleva al menos un pago.');
  const revisados = revisarCadaPago(pagos, medios);
  if (sumaDePagos(revisados) !== totalEnCentavos) throw new PagoNoCuadra('Lo pagado no es el total de la venta.');
  return revisados;
}
