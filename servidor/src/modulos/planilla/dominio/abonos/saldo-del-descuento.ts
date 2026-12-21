/** Lo que mueve el saldo de un descuento, en centavos (`docs/modulos/diseno-planilla.md` §37.4). */
export interface CifrasDelSaldo {
  montoTotalCentavos: number | null;
  /** Lo que tomaron las planillas (aprobadas en la lista; también las calculadas en el motor). */
  tomadoCentavos: number;
  /** Lo que el trabajador devolvió con abonos vigentes. */
  abonadoCentavos: number;
  /** Lo que se le devolvió por haberle descontado de más (reintegros vigentes). */
  reintegradoCentavos: number;
}

/**
 * El saldo de un descuento: el monto total menos lo tomado por las planillas y los abonos, más los reintegros. Es la única
 * fuente del saldo: la usan el motor, la lista, la condonación y el finiquito. Sin monto total no hay saldo (`null`).
 */
export function saldoDelDescuento(cifras: CifrasDelSaldo): number | null {
  if (cifras.montoTotalCentavos === null) return null;
  return cifras.montoTotalCentavos - cifras.tomadoCentavos - cifras.abonadoCentavos + cifras.reintegradoCentavos;
}
