import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Pago, ReciboDelPago } from '../../servicios/pagos.tipos';

/** A quién se le deshace la entrega; `clave` es el descuento del anticipo o el recibo. */
export interface EntregaMarcada {
  clave: string;
  nombre: string;
  monto: string | null;
}

export interface EdicionDeDeshacerEntrega extends EntregaMarcada {
  abierta: boolean;
  motivo: string;
}

export const deshacerCerrado = (): EdicionDeDeshacerEntrega => ({
  abierta: false,
  clave: '',
  nombre: '',
  monto: null,
  motivo: '',
});

export function problemasDeDeshacer({ motivo }: EdicionDeDeshacerEntrega): Record<string, string> {
  const largo = motivo.trim().length;
  if (largo >= 10 && largo <= 300) return {};
  return { motivo: 'Cuente por qué se deshace, con 10 a 300 letras. Por ejemplo: la persona no llegó.' };
}

export const preguntaDeDeshacer = ({ nombre, monto }: Pick<EntregaMarcada, 'nombre' | 'monto'>): string => {
  const dinero = monto === null ? 'este dinero' : `estos ${formatearMonto(monto)}`;
  return `¿Seguro que ${nombre} no recibió ${dinero}? Quedará pendiente de pago. Si firmó, recupere ese papel y márquelo como anulado.`;
};

/**
 * Los recibos del pago cuya entrega se puede deshacer: en el efectivo sin banco, los vigentes; con un retiro, además, solo
 * mientras el retiro siga abierto.
 */
export function recibosPorDeshacer(
  pago: Pick<Pago, 'estado' | 'forma' | 'recibos'>,
  retiroAbierto: boolean,
): ReciboDelPago[] {
  const conEfectivo = pago.forma === 'efectivo_sin_banco' || (pago.forma === 'efectivo' && retiroAbierto);
  if (pago.estado !== 'vigente' || !conEfectivo) return [];
  return pago.recibos.filter((recibo) => recibo.vigente && recibo.entregadoEn !== null);
}
