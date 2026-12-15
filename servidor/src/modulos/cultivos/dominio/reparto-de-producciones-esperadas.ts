import { aDiezmilesimas, deDiezmilesimas } from './dosis.js';
import type { DatosDeProduccionEsperada } from './produccion-esperada.js';

/** La parte del área del origen que pasa al ciclo nuevo, en centésimas de m². */
export interface ProporcionDeAreaDeLaDivision {
  trasladadaCentesimas: number;
  delOrigenCentesimas: number;
}

export interface ProduccionesEsperadasRepartidas {
  /** Lo que conserva el ciclo de origen. */
  origen: DatosDeProduccionEsperada[];
  /** Lo que recibe el ciclo nuevo. */
  nuevo: DatosDeProduccionEsperada[];
}

/**
 * Reparte la producción esperada de cada coproducto entre el origen y el ciclo nuevo en la proporción del área que pasa
 * (mitad hacia arriba, cuatro decimales). Lo que quedaría en cero no se anota, porque una producción esperada es mayor
 * que cero; así el origen conserva el resto y no se cuenta dos veces.
 */
export function repartirProduccionesEsperadas(
  producciones: readonly DatosDeProduccionEsperada[],
  { trasladadaCentesimas, delOrigenCentesimas }: ProporcionDeAreaDeLaDivision,
): ProduccionesEsperadasRepartidas {
  const denominador = BigInt(delOrigenCentesimas);
  const repartidas: ProduccionesEsperadasRepartidas = { origen: [], nuevo: [] };
  if (denominador === 0n) return { origen: producciones.map((p) => ({ ...p })), nuevo: [] };
  for (const { articuloId, cantidad } of producciones) {
    const total = aDiezmilesimas(cantidad);
    const pasa = (total * BigInt(trasladadaCentesimas) * 2n + denominador) / (denominador * 2n);
    const queda = total - pasa;
    if (pasa > 0n) repartidas.nuevo.push({ articuloId, cantidad: deDiezmilesimas(pasa) });
    if (queda > 0n) repartidas.origen.push({ articuloId, cantidad: deDiezmilesimas(queda) });
  }
  return repartidas;
}
