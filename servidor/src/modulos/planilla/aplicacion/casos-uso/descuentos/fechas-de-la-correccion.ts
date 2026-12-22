import { exigirFechaDePago } from '../../../dominio/pagos/reglas-de-pago.js';

/**
 * Las fechas del anticipo correcto: la real queda en el documento, la constancia y la entrega, aunque su mes esté cerrado
 * (no puede ser futura); la de la partida es la real solo si es del mismo mes que la corrección, y si no la de hoy.
 * @throws FechaDePagoInvalida
 */
export function fechasDeLaCorreccion(real: string, hoy: string) {
  exigirFechaDePago(real, hoy);
  const fechaContable = real.slice(0, 7) === hoy.slice(0, 7) ? real : hoy;
  return { fecha: real, fechaContable, entregadoEn: new Date(`${real}T12:00:00-06:00`) };
}
