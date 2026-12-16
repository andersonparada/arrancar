import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { PendienteEnCeroSinConfirmar } from './errores-de-saldo-inicial.js';
import type { DatosDeSaldoInicial } from './saldo-inicial.js';

/**
 * Lo pendiente del período anterior en cero es una afirmación con consecuencias: el finiquito paga lo que el saldo dice que
 * se debe y, si dice 0, no paga ese período (§26.7). Como la columna vale 0 aunque no se llene, quien guarda el saldo
 * confirma que el período se pagó en su totalidad, una vez para el aguinaldo y otra para el Bono 14.
 */
export interface ConfirmacionesDePendienteEnCero {
  aguinaldoPendienteEnCeroConfirmado?: boolean | undefined;
  bono14PendienteEnCeroConfirmado?: boolean | undefined;
}

const PENDIENTES = [
  {
    monto: 'aguinaldoPendientePeriodoAnterior',
    confirmacion: 'aguinaldoPendienteEnCeroConfirmado',
    nombre: 'aguinaldo',
  },
  { monto: 'bono14PendientePeriodoAnterior', confirmacion: 'bono14PendienteEnCeroConfirmado', nombre: 'Bono 14' },
] as const;

/** Las confirmaciones que faltan: de cada pendiente en cero sin confirmar, su clave y su nombre. */
export function confirmacionesFaltantes(
  datos: Pick<DatosDeSaldoInicial, 'aguinaldoPendientePeriodoAnterior' | 'bono14PendientePeriodoAnterior'>,
  confirmaciones: ConfirmacionesDePendienteEnCero,
): { clave: keyof ConfirmacionesDePendienteEnCero; nombre: string }[] {
  return PENDIENTES.filter(
    ({ monto, confirmacion }) => aCentavos(datos[monto]) === 0 && confirmaciones[confirmacion] !== true,
  ).map(({ confirmacion, nombre }) => ({ clave: confirmacion, nombre }));
}

/** @throws PendienteEnCeroSinConfirmar si un pendiente del período anterior está en cero y no se confirmó. */
export function exigirPendientesConfirmados(
  datos: DatosDeSaldoInicial,
  confirmaciones: ConfirmacionesDePendienteEnCero,
): void {
  const faltan = confirmacionesFaltantes(datos, confirmaciones);
  if (faltan.length > 0) throw new PendienteEnCeroSinConfirmar(faltan.map(({ nombre }) => nombre));
}

/** Separa los montos del saldo de las confirmaciones, que no se guardan. */
export function separarConfirmaciones<T extends DatosDeSaldoInicial & ConfirmacionesDePendienteEnCero>(
  solicitud: T,
): { datos: DatosDeSaldoInicial; confirmaciones: ConfirmacionesDePendienteEnCero } {
  const { aguinaldoPendienteEnCeroConfirmado, bono14PendienteEnCeroConfirmado, ...datos } = solicitud;
  return { datos, confirmaciones: { aguinaldoPendienteEnCeroConfirmado, bono14PendienteEnCeroConfirmado } };
}
