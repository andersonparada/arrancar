import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** La carga inicial de la empresa: la fecha de inicio (`null` sin registrar) y si ya se cerró. */
export interface CargaDeLaEmpresa {
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/** Lo que una operación mueve y que no puede moverse antes de la fecha de inicio. */
export interface LoQueSeMueve {
  /** Toca un cargo que vino como saldo inicial. */
  deudaInicial?: boolean;
  /** Usa un saldo a favor o una nota que vinieron como saldo inicial. */
  favorInicial?: boolean;
  /** Entra dinero que no abona ningún documento (anticipo o sobrante). */
  dineroSinDocumento?: boolean;
}

const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

const PARA_CARGARLO = ' Para cargarlo hay que reabrir la carga inicial.';

function mensajeDe({ deudaInicial, favorInicial }: LoQueSeMueve, inicio: string, cerrada: boolean): string {
  const antes = `La fecha no puede ser anterior al ${legible(inicio)} (fecha de inicio).`;
  const reabrir = cerrada ? PARA_CARGARLO : '';
  if (deudaInicial) {
    const salida = cerrada ? 'use la cuenta de apertura' : 'corríjalo o use la cuenta de apertura';
    return `${antes} Lo cobrado antes ya debe venir rebajado en el saldo inicial: ${salida}.`;
  }
  if (favorInicial)
    return `${antes} Lo aplicado o devuelto antes ya debe venir rebajado en Saldos iniciales.${reabrir}`;
  return `El dinero recibido antes del ${legible(inicio)} (fecha de inicio) se carga en Saldos iniciales como saldo a favor.${reabrir}`;
}

export class FechaAnteriorAlInicio extends DatoInvalido {
  readonly codigo = 'fecha_anterior_al_inicio';

  constructor(mueve: LoQueSeMueve, { fechaDeInicio, cerrada }: { fechaDeInicio: string; cerrada: boolean }) {
    super(mensajeDe(mueve, fechaDeInicio, cerrada), { campo: 'fecha' });
  }
}

/**
 * Nada mueve un saldo inicial, ni recibe dinero sin documento, antes de la fecha de inicio (el propio día se acepta).
 * La fecha mínima de la operación es, además, la de lo que toca (emisión, recibo o nota), que revisa quien la registra.
 * Lo usan el cobro, el pago en caja, el saldo a favor, las notas, el cruce, la diferencia menor y la devolución.
 * @throws FechaAnteriorAlInicio
 */
export function exigirFechaDesdeElInicio(fecha: string, carga: CargaDeLaEmpresa, mueve: LoQueSeMueve): void {
  const { fechaDeInicio, cerrada } = carga;
  const algo = mueve.deudaInicial || mueve.favorInicial || mueve.dineroSinDocumento;
  if (!algo || fechaDeInicio === null || fecha >= fechaDeInicio) return;
  throw new FechaAnteriorAlInicio(mueve, { fechaDeInicio, cerrada });
}

/** Verdadero si alguno de los documentos vino como saldo inicial. */
export const hayDeSaldoInicial = (documentos: Iterable<{ origen: string }>): boolean =>
  [...documentos].some(({ origen }) => origen === 'saldo_inicial');
