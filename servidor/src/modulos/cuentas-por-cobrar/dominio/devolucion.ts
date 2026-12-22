import { createHash } from 'node:crypto';
import { DevolucionSinOrigenes, MedioDeDevolucionInvalido, OrigenDeDevolucionInvalido } from './errores-de-saldos.js';

export const MEDIOS_DE_DEVOLUCION = ['cheque', 'nota_de_debito'] as const;
export type MedioDeDevolucion = (typeof MEDIOS_DE_DEVOLUCION)[number];

/** De qué saldo a favor sale una parte: de un recibo o de una nota de crédito sin aplicar. */
export interface OrigenDeDevolucion {
  cobroId: string | null;
  abonoId: string | null;
  montoCentavos: number;
}

export interface Devolucion {
  id: string;
  clienteId: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  montoCentavos: number;
  /** El cheque o la nota de Bancos; nulo si la cuenta no tiene Bancos. */
  movimientoId: string | null;
  motivo: string;
  estado: 'vigente' | 'anulado';
  origenes: OrigenDeDevolucion[];
}

export type DevolucionNueva = Omit<Devolucion, 'estado'>;

/** Con qué se paga: la cuenta de la nota o la chequera del cheque. */
export interface DatosDelPago {
  medio?: MedioDeDevolucion | undefined;
  cuentaBancariaId?: string | undefined;
  chequeraId?: string | undefined;
}

/**
 * Hay líneas, cada una es un recibo **o** una nota (una sola vez) y su monto es mayor que cero.
 * @throws DevolucionSinOrigenes, OrigenDeDevolucionInvalido
 */
export function exigirOrigenesValidos(origenes: readonly OrigenDeDevolucion[]): void {
  if (origenes.length === 0) throw new DevolucionSinOrigenes();
  const vistos = new Set<string>();
  origenes.forEach(({ cobroId, abonoId, montoCentavos }, indice) => {
    const clave = cobroId ?? abonoId ?? '';
    const unSoloOrigen = (cobroId === null) !== (abonoId === null);
    if (!unSoloOrigen || montoCentavos <= 0 || vistos.has(clave)) throw new OrigenDeDevolucionInvalido(indice);
    vistos.add(clave);
  });
}

/**
 * Con Bancos el dinero sale por un cheque (de una chequera) o una nota de débito (de una cuenta). Sin Bancos no se
 * pide medio: la devolución queda registrada sin movimiento y el motivo dice cómo se entregó.
 * @throws MedioDeDevolucionInvalido
 */
export function exigirMedioDeDevolucion(pago: DatosDelPago, bancosActivo: boolean): void {
  if (!bancosActivo) {
    if (pago.medio !== undefined) {
      throw new MedioDeDevolucionInvalido('Sin el módulo Bancos la devolución se registra sin cheque ni nota.');
    }
    return;
  }
  if (pago.medio === undefined) throw new MedioDeDevolucionInvalido('Elija cheque o nota de débito.');
  if (pago.medio === 'cheque' && pago.chequeraId === undefined) {
    throw new MedioDeDevolucionInvalido('Elija la chequera.', 'chequeraId');
  }
  if (pago.medio === 'nota_de_debito' && pago.cuentaBancariaId === undefined) {
    throw new MedioDeDevolucionInvalido('Elija la cuenta bancaria.', 'cuentaBancariaId');
  }
}

export const ACCION_DE_DEVOLVER_DIRECTO = 'devolver_saldo_directo';
export const ACCION_DE_ANULAR_DIRECTO = 'anular_cobro_directo';

const hash = (partes: readonly (string | number)[]): string =>
  createHash('sha256').update(partes.join('|')).digest('hex');

/**
 * El sha-256 que la segunda persona liga a su autorización para devolver: cliente, fecha, total y cada origen
 * (`id:centavos`, ordenados). Quien pide la autorización calcula este mismo texto.
 */
export function hashDeDevolucionDirecta(operacion: {
  clienteId: string;
  fecha: string;
  origenes: readonly OrigenDeDevolucion[];
}): string {
  const total = operacion.origenes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  const origenes = operacion.origenes
    .map(({ cobroId, abonoId, montoCentavos }) => `${cobroId ?? abonoId}:${montoCentavos}`)
    .sort();
  return hash([ACCION_DE_DEVOLVER_DIRECTO, operacion.clienteId, operacion.fecha, total, ...origenes]);
}

/** El sha-256 de la autorización para anular un cobro directo. */
export const hashDeAnulacionDeCobro = (cobroId: string): string => hash([ACCION_DE_ANULAR_DIRECTO, cobroId]);
