/** De una entrada sin factura, lo que todavía cuenta como compra y lo que todavía se va a pagar. En centavos. */
export interface MontosDeUnaEntrada {
  costo: number;
  devuelto: number;
  ligado: number;
  deBaja: number;
  /** De lo dado de baja, lo que no llegó a ser una compra: bonificaciones y regalos. Lo perdonado sí se compró. */
  deBajaSinComprar: number;
  /** El IVA que se espera en la factura de toda la entrada. */
  iva: number;
}

export interface SaldoSinFactura {
  compraCentavos: number;
  porPagarCentavos: number;
  ivaCentavos: number;
}

export function saldoSinFactura({ costo, devuelto, ligado, deBaja, deBajaSinComprar, iva }: MontosDeUnaEntrada) {
  const sinFactura = costo - devuelto - ligado;
  const porPagarCentavos = Math.max(0, sinFactura - deBaja);
  return {
    compraCentavos: Math.max(0, sinFactura - deBajaSinComprar),
    porPagarCentavos,
    ivaCentavos: costo > 0 ? Math.round((iva * porPagarCentavos) / costo) : 0,
  } satisfies SaldoSinFactura;
}
