import { exigirFechaDePago } from '../../../dominio/pagos/reglas-de-pago.js';

/**
 * Las fechas del anticipo correcto: la real queda en el documento, la constancia y la entrega, aunque su mes esté cerrado
 * (no puede ser futura); la de la partida es la real solo si es del mismo mes que la corrección y no es anterior al inicio
 * de la contabilidad (si no, el anticipo no tendría partida y la caja quedaría sin contrapartida); si no, la de hoy.
 * @throws FechaDePagoInvalida
 */
export function fechasDeLaCorreccion(real: string, { hoy, inicio }: { hoy: string; inicio: string | null }) {
  exigirFechaDePago(real, hoy);
  const delMismoMes = real.slice(0, 7) === hoy.slice(0, 7);
  const fechaContable = delMismoMes && (inicio === null || real >= inicio) ? real : hoy;
  return { fecha: real, fechaContable, entregadoEn: new Date(`${real}T12:00:00-06:00`) };
}
