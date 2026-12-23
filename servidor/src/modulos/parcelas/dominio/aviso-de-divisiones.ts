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

function frase({ nombre, medida }: DivisionesDeMas, divisiones: string, terreno: string): string {
  return medida === 'total'
    ? `Las divisiones de ${nombre} suman ${divisiones} y el terreno mide ${terreno} en total.`
    : `Las divisiones de ${nombre} que se aprovechan suman ${divisiones} y su superficie útil es ${terreno}.`;
}

/**
 * «Las divisiones suman más que el terreno», en su medida total o en la útil; nunca bloquea. Nulo si en la unidad de la
 * empresa las dos cifras se leen igual: esa diferencia es el redondeo de las medidas.
 */
export function avisoDeDivisionesDeMas(deMas: DivisionesDeMas, destino: UnidadParaMostrar): string | null {
  const divisiones = enLaUnidad(deMas.divisionesCentesimas, destino);
  const terreno = enLaUnidad(deMas.madreCentesimas, destino);
  if (divisiones === terreno) return null;
  return `${frase(deMas, divisiones, terreno)} Revise sus medidas.`;
}
