import type { FormaDePago } from '../../servicios/pagos.tipos';

/** Lo que pasa al anular un pago: solo se nombra lo que ese pago movió. */
export function consecuenciasDeAnularElPago(forma: FormaDePago): string[] {
  const movioElBanco = forma === 'transferencia' || forma === 'cheque';
  const entregaDeEfectivo = forma === 'efectivo' || forma === 'efectivo_sin_banco';
  return [
    ...(movioElBanco ? ['Se anula el movimiento en el banco (cheques o nota de débito).'] : []),
    'Los recibos de este pago vuelven a quedar por pagar.',
    ...(entregaDeEfectivo ? ['Se pierden las firmas y huellas marcadas.'] : []),
  ];
}
