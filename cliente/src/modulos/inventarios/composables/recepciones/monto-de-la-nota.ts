import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { esMontoValido } from '../compartido/cantidades';

/** Qué está mal en lo que se escribió para rebajar: mayor que cero y hasta el tope. Vacío si está bien. */
export function errorDelMontoDeNota(escrito: string, tope: string): string {
  const monto = String(escrito ?? '').trim();
  const centavos = Math.round(Number(monto) * 100);
  if (!esMontoValido(monto) || centavos <= 0) {
    return `Escriba el monto que rebaja la nota, mayor que cero y hasta ${formatearMonto(tope)}.`;
  }
  if (centavos > Math.round(Number(tope) * 100)) {
    return `La nota solo puede rebajar ${formatearMonto(tope)} más. Baje el monto.`;
  }
  return '';
}
