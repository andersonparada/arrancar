import { CostoConjuntoNoCuadra } from './errores-de-liquidacion.js';

/**
 * Lo ajustado en Inventarios más el deterioro es siempre el saldo del ciclo: si no, el cierre descuadraría el auxiliar.
 * @throws CostoConjuntoNoCuadra
 */
export function exigirQueCuadra<
  T extends { ajustadoCentavos: number; deterioroCentavos: number; diferenciaCentavos: number },
>(liquidacion: T): T {
  const { ajustadoCentavos, deterioroCentavos, diferenciaCentavos } = liquidacion;
  if (ajustadoCentavos + deterioroCentavos !== diferenciaCentavos) throw new CostoConjuntoNoCuadra();
  return liquidacion;
}
