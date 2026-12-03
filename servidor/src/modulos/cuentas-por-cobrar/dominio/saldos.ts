/** Lo que rebaja o sube el saldo de un cargo, en centavos (§3.6 de cartera). */
export interface MovimientosDeUnCargo {
  cobrosCentavos: number;
  abonosCentavos: number;
  retencionesCentavos: number;
  ajustesCentavos: number;
  castigosCentavos: number;
  recuperacionesCentavos: number;
}

/** Lo que consume el saldo libre de un abono, en centavos. */
export interface UsosDeUnAbono {
  aplicadoCentavos: number;
  devueltoCentavos: number;
}

/**
 * Lo que falta cobrar de un cargo: su base (el total, o lo que faltaba al corte en un saldo inicial) menos cobros,
 * notas, retenciones, ajustes y castigos, más lo recuperado de lo castigado. Nunca se guarda: se calcula.
 */
export function saldoDeCargo(baseCentavos: number, m: MovimientosDeUnCargo): number {
  const rebajas = m.cobrosCentavos + m.abonosCentavos + m.retencionesCentavos + m.ajustesCentavos + m.castigosCentavos;
  return baseCentavos - rebajas + m.recuperacionesCentavos;
}

/** Lo que le queda libre a un abono: su base menos lo aplicado a cargos y lo devuelto al cliente. */
export function saldoLibreDeAbono(baseCentavos: number, { aplicadoCentavos, devueltoCentavos }: UsosDeUnAbono): number {
  return baseCentavos - aplicadoCentavos - devueltoCentavos;
}

/** Un documento con su saldo (cargo: lo que falta cobrar; abono: lo que le queda libre). */
export interface SaldoDeDocumento {
  clase: 'cargo' | 'abono';
  saldoCentavos: number;
}

/** Lo que el cliente debe, lo que tiene a favor y el neto, a una fecha. */
export interface ResumenDeSaldo {
  /** Suma de lo que falta cobrar de sus cargos. */
  deudaCentavos: number;
  /** Suma de lo que les queda libre a sus abonos. */
  aFavorCentavos: number;
  /** Deuda menos saldo a favor: negativo si la empresa le debe al cliente. */
  netoCentavos: number;
}

/** Junta los saldos de los documentos de un cliente. Nunca se suman monedas distintas (por ahora solo quetzales). */
export function resumirSaldos(documentos: readonly SaldoDeDocumento[]): ResumenDeSaldo {
  let deudaCentavos = 0;
  let aFavorCentavos = 0;
  for (const { clase, saldoCentavos } of documentos) {
    if (clase === 'cargo') deudaCentavos += saldoCentavos;
    else aFavorCentavos += saldoCentavos;
  }
  return { deudaCentavos, aFavorCentavos, netoCentavos: deudaCentavos - aFavorCentavos };
}
