/** El costo acumulado de un rubro, en centavos. */
export interface CostoDeRubro {
  rubroId: string;
  centavos: number;
}

/** Las áreas que fijan la proporción, en centésimas de m². */
export interface AreasDeLaDivision {
  trasladadaCentesimas: number;
  delOrigenCentesimas: number;
}

/** Lo que pasa de un rubro al ciclo nuevo. */
export interface TrasladoDeRubro {
  rubroId: string;
  montoCentavos: number;
}

/** Redondeo de mitad hacia arriba de `valor × parte ÷ total`, sin pasar por números de coma flotante. */
function proporcional(valor: number, areas: AreasDeLaDivision): number {
  const { trasladadaCentesimas, delOrigenCentesimas } = areas;
  const total = BigInt(delOrigenCentesimas);
  const numerador = BigInt(valor) * BigInt(trasladadaCentesimas);
  return Number((2n * numerador + total) / (2n * total));
}

/**
 * Lo que pasa al ciclo nuevo, rubro por rubro, en proporción a los m² que se trasladan (`diseno-cultivos.md` §22.3).
 * Cada rubro redondea sobre el acumulado de los anteriores, así los renglones suman exactamente el traslado del total
 * y el último rubro absorbe el redondeo. Los rubros sin saldo a favor no pasan nada.
 */
export function trasladarCostos(costos: readonly CostoDeRubro[], areas: AreasDeLaDivision): TrasladoDeRubro[] {
  const traslados: TrasladoDeRubro[] = [];
  let acumulado = 0;
  let trasladado = 0;
  for (const { rubroId, centavos } of costos) {
    if (centavos <= 0) continue;
    acumulado += centavos;
    const hastaAqui = proporcional(acumulado, areas);
    if (hastaAqui > trasladado) traslados.push({ rubroId, montoCentavos: hastaAqui - trasladado });
    trasladado = hastaAqui;
  }
  return traslados;
}
