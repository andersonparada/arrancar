import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** La carga inicial de la empresa: la fecha de inicio (`null` sin registrar) y si ya se cerró. */
export interface CargaDeLaEmpresa {
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/**
 * La venta o entrega que se registra (VCJ-8, punto 27): al fiado o de contado ya entregada, la entrega de un pedido, o
 * un pedido que recibe anticipo. Un pedido sin anticipo no mueve nada y no se indica.
 */
export interface VentaQueSeRegistra {
  clase: 'al_fiado' | 'de_contado' | 'entrega' | 'anticipo';
  /** El día en que se registra: antes del inicio no hay ventas ni entregas. */
  hoy: string;
}

/** Lo que una operación mueve y que no puede moverse antes de la fecha de inicio. */
export interface LoQueSeMueve {
  /** Toca un cargo que vino como saldo inicial. */
  deudaInicial?: boolean;
  /** Usa un saldo a favor o una nota que vinieron como saldo inicial. */
  favorInicial?: boolean;
  /** Entra dinero que no abona ningún documento (anticipo o sobrante). */
  dineroSinDocumento?: boolean;
  /** Se registra una venta, un pedido con anticipo o una entrega. */
  venta?: VentaQueSeRegistra;
  /**
   * Devuelve saldo a una deuda: rechazar un cheque, recuperar un castigo, anular un cobro, un ajuste o un castigo, y
   * quitar una aplicación o una retención. Anular la venta entera no: no deja deuda.
   */
  reabreSaldo?: boolean;
}

const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

const PARA_CARGARLO = ' Para cargarlo hay que reabrir la carga inicial.';

const LO_YA_VENDIDO = {
  al_fiado: 'lo que el cliente quedó debiendo se carga en Saldos iniciales',
  de_contado: 'ese dinero ya es parte de los saldos con que empezó la empresa',
};

const dineroSinDocumentoDe = (inicio: string, reabrir: string): string =>
  `El dinero recibido antes del ${legible(inicio)} (fecha de inicio) se carga en Saldos iniciales como saldo a favor.${reabrir}`;

function mensajeDeVenta({ clase, hoy }: VentaQueSeRegistra, inicio: string, cerrada: boolean): string {
  if (hoy < inicio) {
    const reabrir = cerrada ? ' Para corregirla hay que reabrir la carga inicial.' : '';
    return `Su empresa empieza en Arrancar el ${legible(inicio)} (fecha de inicio): antes de ese día no se registran ventas ni entregas. Si ya empezó, corrija la fecha de inicio en los datos de la empresa.${reabrir}`;
  }
  if (clase === 'anticipo' || clase === 'entrega') return dineroSinDocumentoDe(inicio, cerrada ? PARA_CARGARLO : '');
  const reabrir = cerrada && clase === 'al_fiado' ? PARA_CARGARLO : '';
  return `Lo vendido antes del ${legible(inicio)} (fecha de inicio) no se registra como venta: ${LO_YA_VENDIDO[clase]}.${reabrir}`;
}

function mensajeDe(mueve: LoQueSeMueve, inicio: string, cerrada: boolean): string {
  const { deudaInicial, favorInicial, venta } = mueve;
  if (venta) return mensajeDeVenta(venta, inicio, cerrada);
  const antes = `La fecha no puede ser anterior al ${legible(inicio)} (fecha de inicio).`;
  if (mueve.reabreSaldo) {
    return `${antes} Si ocurrió antes, elija una fecha de inicio anterior; si la carga ya está cerrada, hay que reabrirla.`;
  }
  const reabrir = cerrada ? PARA_CARGARLO : '';
  if (deudaInicial) {
    const salida = cerrada ? 'use la cuenta de apertura' : 'corríjalo o use la cuenta de apertura';
    return `${antes} Lo cobrado antes ya debe venir rebajado en el saldo inicial: ${salida}.`;
  }
  if (favorInicial)
    return `${antes} Lo aplicado o devuelto antes ya debe venir rebajado en Saldos iniciales.${reabrir}`;
  return dineroSinDocumentoDe(inicio, reabrir);
}

/** Verdadero si la operación mueve algo que no puede moverse antes de la fecha de inicio. */
export const mueveAlgo = ({ deudaInicial, favorInicial, dineroSinDocumento, venta, reabreSaldo }: LoQueSeMueve) =>
  Boolean(deudaInicial || favorInicial || dineroSinDocumento || venta || reabreSaldo);

export class FechaAnteriorAlInicio extends DatoInvalido {
  readonly codigo = 'fecha_anterior_al_inicio';

  constructor(mueve: LoQueSeMueve, { fechaDeInicio, cerrada }: { fechaDeInicio: string; cerrada: boolean }) {
    super(mensajeDe(mueve, fechaDeInicio, cerrada), { campo: 'fecha' });
  }
}

/**
 * Nada mueve un saldo inicial, ni reabre una deuda, ni recibe dinero sin documento, ni registra una venta o entrega,
 * antes de la fecha de inicio (el propio día se acepta).
 * La fecha mínima de la operación es, además, la de lo que toca (emisión, recibo o nota), que revisa quien la registra.
 * Lo usan el cobro, el pago en caja, el saldo a favor, las notas, el cruce, la diferencia menor, la devolución, la venta
 * y la entrega.
 * @throws FechaAnteriorAlInicio
 */
export function exigirFechaDesdeElInicio(fecha: string, carga: CargaDeLaEmpresa, mueve: LoQueSeMueve): void {
  const { fechaDeInicio, cerrada } = carga;
  if (!mueveAlgo(mueve) || fechaDeInicio === null || fecha >= fechaDeInicio) return;
  throw new FechaAnteriorAlInicio(mueve, { fechaDeInicio, cerrada });
}

/** Verdadero si alguno de los documentos vino como saldo inicial. */
export const hayDeSaldoInicial = (documentos: Iterable<{ origen: string }>): boolean =>
  [...documentos].some(({ origen }) => origen === 'saldo_inicial');
