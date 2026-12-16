/**
 * Lo que falta por gastar según el presupuesto del ciclo a la fecha de una cosecha (corrección 13): lo mayor entre el
 * presupuesto total menos el costo real a la fecha y el presupuesto de los meses posteriores, nunca negativo. Si el ciclo
 * no tiene presupuesto no hay pendiente que estimar (`null`).
 */
export function presupuestoPendiente(entrada: {
  totalCentavos: number;
  costoRealCentavos: number;
  posteriorCentavos: number;
}): number | null {
  const { totalCentavos, costoRealCentavos, posteriorCentavos } = entrada;
  if (totalCentavos <= 0) return null;
  return Math.max(totalCentavos - costoRealCentavos, posteriorCentavos, 0);
}
