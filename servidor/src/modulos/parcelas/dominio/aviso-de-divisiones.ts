import type { DivisionesDeMas } from './superficie-cultivable.js';
import { deCentesimasDeM2, type FactoresDeSuperficie, type UnidadConCuerda } from './superficie.js';

export const CODIGO_DE_DIVISIONES_DE_MAS = 'divisiones_mayores_que_el_terreno';

/** La unidad en que la empresa lee sus superficies, con los factores para convertir. */
export interface UnidadParaMostrar extends UnidadConCuerda {
  factores: FactoresDeSuperficie;
}

const ABREVIATURAS: Partial<Record<UnidadConCuerda['unidad'], string>> = {
  manzana: 'mz',
  hectarea: 'ha',
  cuerda: 'cuerdas',
  m2: 'm²',
};

function enLaUnidad(centesimas: number, destino: UnidadParaMostrar): string {
  const cifra = deCentesimasDeM2(centesimas, destino, destino.factores);
  const sinCeros = cifra.includes('.') ? cifra.replace(/\.?0+$/, '') : cifra;
  return `${sinCeros} ${ABREVIATURAS[destino.unidad] ?? destino.unidad}`;
}

/**
 * «Las divisiones suman más que el terreno»; nunca bloquea. Nulo si en la unidad de la empresa las dos cifras se leen
 * igual: esa diferencia es el redondeo de las medidas.
 */
export function avisoDeDivisionesDeMas(deMas: DivisionesDeMas, destino: UnidadParaMostrar): string | null {
  const divisiones = enLaUnidad(deMas.divisionesCentesimas, destino);
  const terreno = enLaUnidad(deMas.madreCentesimas, destino);
  if (divisiones === terreno) return null;
  return `Las divisiones de ${deMas.nombre} suman ${divisiones} y el terreno mide ${terreno}. Revise sus medidas.`;
}
