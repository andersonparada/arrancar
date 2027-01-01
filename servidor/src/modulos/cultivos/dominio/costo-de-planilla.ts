/**
 * El costo que una planilla aprobada trae de las tarjetas del día (`diseno-dia-de-la-cuadrilla.md` §13): cómo se parte
 * entre las labores de una tarjeta y lo que de él se informa a Contabilidad.
 */
import type { LineaDeCostoDePlanilla } from '../../core/contratos/cultivos.contratos.js';
import { repartirEnProporcion } from '../../core/compartido/dominio/reparto-proporcional.js';

/** En centavos. Las liberaciones restan. */
export interface ImportesDePlanilla {
  salarialCentavos: number;
  cargasCentavos: number;
  sinIgssCentavos: number;
  liberacionesCentavos: number;
}

export const netoDe = ({ salarialCentavos, cargasCentavos, liberacionesCentavos }: ImportesDePlanilla): number =>
  salarialCentavos + cargasCentavos - liberacionesCentavos;

const IMPORTES = ['salarialCentavos', 'cargasCentavos', 'sinIgssCentavos', 'liberacionesCentavos'] as const;

/** Si un cable cruza dos siembras, la tarjeta tiene una labor en cada una: cada importe va en proporción a sus jornales. */
export function partirEntreLabores(importes: ImportesDePlanilla, jornales: readonly number[]): ImportesDePlanilla[] {
  const pesos = jornales.map((dias) => Math.round(dias * 100));
  const repartibles = pesos.some((peso) => peso > 0) ? pesos : pesos.map(() => 1);
  const partes = IMPORTES.map((importe) => repartirEnProporcion(importes[importe], repartibles));
  return jornales.map((_, i) => ({
    salarialCentavos: partes[0]![i]!,
    cargasCentavos: partes[1]![i]!,
    sinIgssCentavos: partes[2]![i]!,
    liberacionesCentavos: partes[3]![i]!,
  }));
}

/** Una línea por finca y cultivo (o por la bolsa de la finca); lo que queda en cero no se informa. */
export function lineasDeCostoDePlanilla(partes: readonly LineaDeCostoDePlanilla[]): LineaDeCostoDePlanilla[] {
  const sumadas = new Map<string, LineaDeCostoDePlanilla>();
  for (const parte of partes) {
    const { localidadId, cultivoId, claseDeCiclo, aBolsa, aVariacion } = parte;
    const llave = [localidadId, cultivoId ?? '', claseDeCiclo === 'formacion', aBolsa, aVariacion === true].join('|');
    const montoCentavos = (sumadas.get(llave)?.montoCentavos ?? 0) + parte.montoCentavos;
    sumadas.set(llave, { ...parte, montoCentavos });
  }
  return [...sumadas.values()].filter(({ montoCentavos }) => montoCentavos !== 0);
}
