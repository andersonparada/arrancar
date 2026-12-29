/** Lógica pura: lo que dice el campo del dinero sin recibo de la ventana de depósito. */
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';

const SIN_CIFRA = 'Ventas de contado y restos de depósitos que todavía no llevó al banco.';

export function ayudaDelDineroSinRecibo(topeCentavos: number | null, alCorregir: boolean): string {
  if (topeCentavos === null || topeCentavos < 0) return SIN_CIFRA;
  const monto = formatearMonto(centavosATexto(topeCentavos));
  if (alCorregir) return `Hoy puede depositar hasta ${monto}. Puede bajarlo.`;
  return topeCentavos === 0
    ? 'No hay dinero guardado sin recibo.'
    : `Hay ${monto} guardados sin recibo. Escriba solo lo que llevó al banco.`;
}

/** Lo que escribe «Depositar todo»; `null` si no se ofrece: al corregir o sin nada guardado. */
export const montoDeDepositarTodo = (topeCentavos: number | null, alCorregir: boolean): string | null =>
  !alCorregir && topeCentavos !== null && topeCentavos > 0 ? centavosATexto(topeCentavos) : null;
