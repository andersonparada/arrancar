import type { FormaDeCancelacion, LineaPlanificada } from '../plan-de-hecho.js';

/** Una línea de la cuenta bancaria: lleva la cuenta como llave del enlace y como auxiliar. */
export function lineaDeBanco(cuentaBancariaId: string, monto: { debe: number } | { haber: number }): LineaPlanificada {
  return {
    rol: 'cuenta_bancaria',
    llave: cuentaBancariaId,
    cuentaBancariaId,
    debe: 'debe' in monto ? monto.debe : 0,
    haber: 'haber' in monto ? monto.haber : 0,
  };
}

/** Cómo se deshace lo contabilizado según lo que hizo Bancos: sin inverso «nunca existió» (se cancela); si no, se reversa. */
export function formaSegunBancos(anulacionEnBancos: 'sin_inverso' | 'con_inverso' | null): FormaDeCancelacion {
  return anulacionEnBancos === 'sin_inverso' ? { forma: 'cancelar', sinVeto: false } : { forma: 'reversar' };
}

/** Una línea todavía sin monto: lo pone `parContable`. */
export type LineaSinMonto = Omit<LineaPlanificada, 'debe' | 'haber'>;

/** Un cargo contra su abono por el mismo monto; con `invertido` (lo que resta, como una nota de crédito) van al revés. */
export function parContable(
  cargo: LineaSinMonto,
  abono: LineaSinMonto,
  { monto, invertido }: { monto: number; invertido: boolean },
): LineaPlanificada[] {
  const [alDebe, alHaber] = invertido ? [abono, cargo] : [cargo, abono];
  return [
    { ...alDebe, debe: monto, haber: 0 },
    { ...alHaber, debe: 0, haber: monto },
  ];
}
