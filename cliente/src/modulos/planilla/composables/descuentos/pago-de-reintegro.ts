import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDePagoDeReintegro } from '../../servicios/descuentos.tipos';

/** El pago de un reintegro «por pagar», como se escribe debajo de su fila. */
export interface EdicionDePagoDeReintegro {
  /** El reintegro que se paga; `null` si no se está pagando ninguno. */
  id: string | null;
  monto: string;
  forma: 'transferencia' | 'cheque';
  fecha: string;
  cuentaBancariaId: string | null;
  chequeraId: string | null;
  referencia: string;
}

export const sinPagoDeReintegro = (): EdicionDePagoDeReintegro => ({
  id: null,
  monto: '',
  forma: 'transferencia',
  fecha: '',
  cuentaBancariaId: null,
  chequeraId: null,
  referencia: '',
});

export function erroresDelPagoDeReintegro(pago: EdicionDePagoDeReintegro): Record<string, string> {
  if (pago.forma === 'transferencia' && !pago.cuentaBancariaId) {
    return { cuentaBancariaId: 'Elija la cuenta de la empresa de donde sale el reintegro.' };
  }
  return pago.forma === 'cheque' && !pago.chequeraId ? { chequeraId: 'Elija la chequera del cheque.' } : {};
}

export function datosDelPagoDeReintegro(pago: EdicionDePagoDeReintegro): DatosDePagoDeReintegro {
  const referencia = textoONulo(pago.referencia);
  return {
    forma: pago.forma,
    fecha: textoONulo(pago.fecha),
    ...(pago.forma === 'transferencia'
      ? { cuentaBancariaId: pago.cuentaBancariaId ?? '' }
      : { chequeraId: pago.chequeraId ?? '' }),
    ...(referencia ? { referencia } : {}),
  };
}

/** Lo que se confirma antes de sacar el dinero; `medio` es la cuenta o la chequera elegida. */
export function resumenDelPagoDeReintegro(
  pago: EdicionDePagoDeReintegro,
  datos: { persona: string; medio: string },
): string {
  const como = pago.forma === 'transferencia' ? 'por transferencia desde' : 'con un cheque no negociable de';
  return `Se pagan ${formatearMonto(pago.monto)} a ${datos.persona} ${como} ${datos.medio}. Queda registrado en el libro de bancos y ese monto deja de contar como descontado a la persona.`;
}
