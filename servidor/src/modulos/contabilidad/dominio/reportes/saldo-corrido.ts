/** Un movimiento con lo que sube y baja una cuenta: debe y haber en centavos. */
export interface MovimientoConMontos {
  debeCentavos: number;
  haberCentavos: number;
}

export type ConSaldoCorrido<T extends MovimientoConMontos> = T & { saldoCentavos: number };

/** El saldo después de cada movimiento: positivo es deudor y negativo, acreedor. */
export function conSaldoCorrido<T extends MovimientoConMontos>(
  saldoAnteriorCentavos: number,
  movimientos: readonly T[],
): { movimientos: Array<ConSaldoCorrido<T>>; saldoFinalCentavos: number } {
  let saldo = saldoAnteriorCentavos;
  const conSaldo = movimientos.map((movimiento) => {
    saldo += movimiento.debeCentavos - movimiento.haberCentavos;
    return { ...movimiento, saldoCentavos: saldo };
  });
  return { movimientos: conSaldo, saldoFinalCentavos: saldo };
}

/** Un saldo con signo repartido en sus dos columnas: el deudor y el acreedor. */
export function columnasDeSaldo(saldoCentavos: number): { deudorCentavos: number; acreedorCentavos: number } {
  return saldoCentavos >= 0
    ? { deudorCentavos: saldoCentavos, acreedorCentavos: 0 }
    : { deudorCentavos: 0, acreedorCentavos: -saldoCentavos };
}
