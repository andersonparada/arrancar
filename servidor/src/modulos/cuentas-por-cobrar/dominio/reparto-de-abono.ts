/** Un cargo vigente que todavía debe algo, en el orden en que se le aplica. */
export interface CargoParaRepartir {
  id: string;
  saldoCentavos: number;
}

export interface AplicacionACargo {
  cargoId: string;
  montoCentavos: number;
}

export interface RepartoDeAbono {
  aplicaciones: AplicacionACargo[];
  /** Lo que no encontró cargo donde aplicarse: queda como saldo libre del abono. */
  saldoLibreCentavos: number;
}

/**
 * Reparte un abono (nota de crédito o de abono) entre los cargos que le tocan, en el orden dado: a cada uno le rebaja
 * hasta su saldo. Lo que sobra queda como saldo libre del abono (la factura ya estaba cobrada, o la nota rebaja más de
 * lo que se debe).
 */
export function repartirAbono(totalCentavos: number, cargos: readonly CargoParaRepartir[]): RepartoDeAbono {
  const aplicaciones: AplicacionACargo[] = [];
  let porAplicar = totalCentavos;
  for (const { id, saldoCentavos } of cargos) {
    const montoCentavos = Math.min(porAplicar, Math.max(saldoCentavos, 0));
    if (montoCentavos <= 0) continue;
    aplicaciones.push({ cargoId: id, montoCentavos });
    porAplicar -= montoCentavos;
  }
  return { aplicaciones, saldoLibreCentavos: porAplicar };
}
