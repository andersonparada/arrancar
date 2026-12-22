import { CierreSinCuadrar, CostoConjuntoNoCuadra } from './errores-de-liquidacion.js';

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

/**
 * La fila `liquidacion` del auxiliar es el saldo del ciclo menos el deterioro; debe ser igual, en centavos, a lo que el
 * cierre manda a Inventarios. Si no, el auxiliar y el mayor se descuadran sin que nadie lo vea.
 * @throws CierreSinCuadrar
 */
export function exigirCuadreConElAuxiliar(
  cierre: { saldoCentavos: number; mandadoAInventariosCentavos: number; deterioroCentavos: number },
  cicloId: string,
): void {
  const { saldoCentavos, mandadoAInventariosCentavos, deterioroCentavos } = cierre;
  if (saldoCentavos - deterioroCentavos !== mandadoAInventariosCentavos) throw new CierreSinCuadrar(cicloId);
}
