import { createHash } from 'node:crypto';
import { DevolucionSinOrigenes, OrigenDeDevolucionInvalido } from './errores-de-saldos.js';
import type { MedioDeDevolucion } from './medios-de-devolucion.js';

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
  medio: MedioDeDevolucion;
  /** La que se escribió; la de un cheque o nota de Bancos la da su movimiento. */
  referencia: string | null;
  /** Nulo solo en las devoluciones anteriores a que se pidiera. */
  recibidoPor: string | null;
  /** La autorización de la segunda persona, si el dinero salió de un cobro directo. */
  autorizacionId: string | null;
  /** El cheque o la nota de Bancos; nulo en lo que no pasa por Bancos. */
  movimientoId: string | null;
  motivo: string;
  estado: 'vigente' | 'anulado';
  origenes: OrigenDeDevolucion[];
}

export type DevolucionNueva = Omit<Devolucion, 'estado' | 'recibidoPor'> & { recibidoPor: string };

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

export const ACCION_DE_DEVOLVER_DIRECTO = 'devolver_saldo_directo';
export const ACCION_DE_ANULAR_DIRECTO = 'anular_cobro_directo';

const hash = (partes: readonly (string | number)[]): string =>
  createHash('sha256').update(partes.join('|')).digest('hex');

/**
 * El sha-256 que la segunda persona liga a su autorización para devolver: cliente, fecha, total, medio y cada origen
 * (`id:centavos`, ordenados). Quien pide la autorización calcula este mismo texto.
 */
export function hashDeDevolucionDirecta(operacion: {
  clienteId: string;
  fecha: string;
  medio: MedioDeDevolucion;
  origenes: readonly OrigenDeDevolucion[];
}): string {
  const total = operacion.origenes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  const origenes = operacion.origenes
    .map(({ cobroId, abonoId, montoCentavos }) => `${cobroId ?? abonoId}:${montoCentavos}`)
    .sort();
  const { clienteId, fecha, medio } = operacion;
  return hash([ACCION_DE_DEVOLVER_DIRECTO, clienteId, fecha, total, medio, ...origenes]);
}

/** El sha-256 de la autorización para anular un cobro directo. */
export const hashDeAnulacionDeCobro = (cobroId: string): string => hash([ACCION_DE_ANULAR_DIRECTO, cobroId]);
