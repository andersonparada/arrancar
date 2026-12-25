/** Lógica pura de la ventana de cobro: filas de pago, restante, vuelto y lo que se manda al servidor. */
import { centavosDeMonto, errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { PagoPedido } from '../servicios/ventas.api';

export interface MedioParaCobrar {
  id: string;
  nombre: string;
  esEfectivo: boolean;
  pideReferencia: boolean;
  esCheque: boolean;
}

export interface PagoEnEdicion {
  /** Para distinguir filas al agregar y quitar. */
  clave: number;
  medioId: string | null;
  monto: string;
  recibido: string;
  referencia: string;
  banco: string;
}

export const pagoVacio = (clave: number, medioId: string | null, montoEnCentavos: number): PagoEnEdicion => ({
  clave,
  medioId,
  monto: montoEnCentavos > 0 ? centavosATexto(montoEnCentavos) : '',
  recibido: '',
  referencia: '',
  banco: '',
});

/** Cuánto falta por cubrir (positivo) o sobra (negativo) con lo escrito en las filas. */
export function restantePorCobrar(totalEnCentavos: number, pagos: readonly PagoEnEdicion[]): number {
  const cubierto = pagos.reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0);
  return totalEnCentavos - cubierto;
}

/**
 * Las filas con lo que de verdad cuenta: «Recibe» solo se ve con efectivo, así que lo que quedó escrito antes de
 * cambiar de medio no se revisa ni da vuelto.
 */
const sinRecibidoOculto = (pagos: readonly PagoEnEdicion[], medios: readonly MedioParaCobrar[]): PagoEnEdicion[] =>
  pagos.map((pago) =>
    medios.find((medio) => medio.id === pago.medioId)?.esEfectivo ? pago : { ...pago, recibido: '' },
  );

const malEscrita = ({ monto, recibido }: PagoEnEdicion): boolean =>
  errorDeMonto(monto) !== null || errorDeMonto(recibido) !== null;

/** Alguna cifra a la vista en las filas está mal escrita: con ella no se suma ni se calcula nada. */
export const hayPagosPorRevisar = (pagos: readonly PagoEnEdicion[], medios: readonly MedioParaCobrar[]): boolean =>
  sinRecibidoOculto(pagos, medios).some(malEscrita);

/** Lo que suman las filas, en centavos; una cifra mal escrita no suma (ver `hayPagosPorRevisar`). */
export const pagadoDe = (pagos: readonly PagoEnEdicion[]): number =>
  pagos.reduce((suma, pago) => suma + (centavosDeMonto(pago.monto) ?? 0), 0);

/** El vuelto de una fila de efectivo; `null` si no escribió lo recibido, no alcanza o hay una cifra mal escrita. */
export function vueltoDelPago(pago: PagoEnEdicion): number | null {
  if (malEscrita(pago)) return null;
  const recibido = aCentavos(pago.recibido);
  const monto = aCentavos(pago.monto);
  if (recibido === null || monto === null || recibido < monto) return null;
  return recibido - monto;
}

/** El vuelto de todos los pagos en efectivo; `null` mientras ninguno diga con cuánto le pagan. */
export function vueltoTotal(pagos: readonly PagoEnEdicion[], medios: readonly MedioParaCobrar[]): number | null {
  if (hayPagosPorRevisar(pagos, medios)) return null;
  const vueltos = sinRecibidoOculto(pagos, medios)
    .map(vueltoDelPago)
    .filter((vuelto): vuelto is number => vuelto !== null);
  return vueltos.length > 0 ? vueltos.reduce((suma, vuelto) => suma + vuelto, 0) : null;
}

/**
 * Billetes con los que el cliente suele pagar: el monto exacto y los siguientes redondeos que lo cubren, para llenar
 * «Recibe» con un toque.
 */
export function sugerenciasDeRecibido(montoEnCentavos: number): number[] {
  if (montoEnCentavos <= 0) return [];
  const sugerencias = new Set<number>([montoEnCentavos]);
  for (const paso of [1000, 5000, 10000, 20000]) {
    sugerencias.add(Math.ceil(montoEnCentavos / paso) * paso);
  }
  return [...sugerencias].sort((a, b) => a - b).slice(0, 4);
}

/** Lo que falta de una fila de efectivo: lo recibido, si lo escribió, debe alcanzar para el monto. */
function problemaDelEfectivo(pago: PagoEnEdicion): string | null {
  const malEscrito = errorDeMonto(pago.recibido);
  if (malEscrito) return `Revise «Recibe»: ${malEscrito}`;
  const faltaRecibido = pago.recibido.trim() && vueltoDelPago(pago) === null;
  return faltaRecibido ? 'Lo que recibe en efectivo no alcanza para el monto de esa fila.' : null;
}

/** Lo que falta de la referencia de una tarjeta, transferencia o cheque. */
function problemaDeLaReferencia(pago: PagoEnEdicion, medio: MedioParaCobrar): string | null {
  if (medio.pideReferencia && !pago.referencia.trim()) return `${medio.nombre} pide su número de referencia.`;
  return medio.esCheque && !pago.banco.trim() ? 'Un cheque lleva el nombre del banco.' : null;
}

function problemaDeUnPago(pago: PagoEnEdicion, medio: MedioParaCobrar | undefined): string | null {
  if (!medio) return 'Elija el medio de pago de cada fila.';
  const malEscrito = errorDeMonto(pago.monto);
  if (malEscrito) return `Revise el monto de ${medio.nombre}: ${malEscrito}`;
  const monto = aCentavos(pago.monto);
  if (monto === null || monto <= 0) return `Escriba cuánto se cobra con ${medio.nombre}.`;
  return problemaDeLaReferencia(pago, medio) ?? (medio.esEfectivo ? problemaDelEfectivo(pago) : null);
}

/** Qué corregir en las filas antes de enviar; `null` si están completas. El servidor revisa el resto. */
export function problemaDelCobro(pagos: readonly PagoEnEdicion[], medios: readonly MedioParaCobrar[]): string | null {
  for (const pago of pagos) {
    const problema = problemaDeUnPago(
      pago,
      medios.find((candidato) => candidato.id === pago.medioId),
    );
    if (problema) return problema;
  }
  return null;
}

const textoONulo = (texto: string): string | null => texto.trim() || null;

/** Los pagos como los pide el servidor; solo el efectivo lleva «recibido», solo el cheque lleva banco. */
export function pagosPedidos(pagos: readonly PagoEnEdicion[], medios: readonly MedioParaCobrar[]): PagoPedido[] {
  return pagos.map((pago) => {
    const medio = medios.find((candidato) => candidato.id === pago.medioId);
    return {
      medioId: pago.medioId ?? '',
      monto: pago.monto.trim(),
      recibido: medio?.esEfectivo ? textoONulo(pago.recibido) : null,
      referencia: textoONulo(pago.referencia),
      bancoDelCheque: medio?.esCheque ? textoONulo(pago.banco) : null,
    };
  });
}

/** Los medios del catálogo tal como los usa el cobro; el cheque se reconoce por su clave de sistema. */
export const mediosParaCobrar = <T extends { claveDeSistema: string | null }>(medios: T[]) =>
  medios.map((medio) => ({ ...medio, esCheque: medio.claveDeSistema === 'cheque' }));
