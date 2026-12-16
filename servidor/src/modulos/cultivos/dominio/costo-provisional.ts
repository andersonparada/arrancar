/** Lo que hace falta para costear lo que entra a bodega en una cosecha (`diseno-cultivos.md` §3.6, punto 2). */
export interface EntradaDeCostoProvisional {
  /** `estimado`: (saldo + presupuesto pendiente) entre la producción esperada pendiente; `acumulado`: el costo real a la fecha entre lo cosechado. */
  modo: 'estimado' | 'acumulado';
  /** Lo que queda en proceso del ciclo a la fecha: cargos menos cosechas y pérdidas ya dadas de baja, en centavos. */
  saldoCentavos: number;
  /** Los cargos del ciclo a la fecha (costo real, §3.5), en centavos. */
  costoRealCentavos: number;
  /** Nulo si el ciclo no tiene presupuesto: entonces se usa el costo acumulado. */
  presupuestoPendienteCentavos: number | null;
  /** En diezmilésimas de la unidad base del principal; nula si el ciclo no tiene producción esperada. */
  produccionEsperada: bigint | null;
  /** Lo ya cosechado que cuenta en la producción, en diezmilésimas. */
  cosechadoAntes: bigint;
  /** Lo que cuenta en la producción en esta cosecha, en diezmilésimas, mayor que cero. */
  cantidad: bigint;
}

/** Redondeo al entero más cercano (mitad hacia arriba) de una división de enteros no negativos. */
function dividirRedondeando(numerador: bigint, divisor: bigint): bigint {
  if (divisor === 0n) return 0n;
  return (numerador * 2n + divisor) / (divisor * 2n);
}

function costoEstimado(entrada: EntradaDeCostoProvisional): bigint | null {
  const { produccionEsperada, presupuestoPendienteCentavos, saldoCentavos, cosechadoAntes, cantidad } = entrada;
  if (produccionEsperada === null || presupuestoPendienteCentavos === null) return null;
  const pendiente = produccionEsperada - cosechadoAntes;
  if (pendiente <= 0n) return null;
  const porAbsorber = BigInt(Math.max(saldoCentavos, 0) + presupuestoPendienteCentavos);
  return dividirRedondeando(porAbsorber * cantidad, pendiente);
}

function costoAcumulado(entrada: EntradaDeCostoProvisional): bigint {
  const { costoRealCentavos, cosechadoAntes, cantidad } = entrada;
  return dividirRedondeando(BigInt(Math.max(costoRealCentavos, 0)) * cantidad, cosechadoAntes + cantidad);
}

/**
 * El costo provisional de lo que cuenta en la producción de la cosecha, en centavos (CU-P6 = a). Nunca pasa de lo que
 * queda en proceso: la última cosecha absorbe el saldo y el cierre del ciclo ajusta la diferencia.
 */
export function costoProvisional(entrada: EntradaDeCostoProvisional): number {
  const costo = (entrada.modo === 'estimado' ? costoEstimado(entrada) : null) ?? costoAcumulado(entrada);
  const tope = BigInt(Math.max(entrada.saldoCentavos, 0));
  return Number(costo < tope ? costo : tope);
}
