import { FormulaInvalida } from '../errores-de-concepto.js';
import type { NodoDeFormula } from './arbol.js';
import { analizarFormula } from './analizador.js';
import { aCentavosDelResultado, aEscalado } from './escala.js';
import { evaluarFormula } from './evaluador.js';
import { usosDeFormula, type UsosDeFormula } from './usos-de-formula.js';

/** Los datos de ejemplo de la solicitud, como texto decimal (`"3500.00"`); nunca vienen de un trabajador real. */
export interface EjemploDeFormula {
  variables: ReadonlyMap<string, string>;
  parametros: ReadonlyMap<string, string>;
  conceptos: ReadonlyMap<string, string>;
}

export interface PruebaDeFormula {
  arbol: NodoDeFormula;
  usos: UsosDeFormula;
  /** Los datos que la fórmula usa y el ejemplo no trae (con `param.` antes de los parámetros). */
  faltantes: string[];
  /** El resultado en centavos, o `null` si faltan datos. */
  centavos: bigint | null;
}

function numeros(origen: ReadonlyMap<string, string>, nombres: readonly string[]): Map<string, bigint> {
  const datos = new Map<string, bigint>();
  for (const nombre of nombres) {
    const texto = origen.get(nombre);
    if (texto === undefined) continue;
    const valor = aEscalado(texto);
    if (valor === null)
      throw new FormulaInvalida(`El dato de ejemplo «${nombre}» no es un número (hasta 4 decimales).`);
    datos.set(nombre, valor);
  }
  return datos;
}

/**
 * Analiza una fórmula y, si el ejemplo trae todo lo que usa, la evalúa. No guarda nada ni toca trabajadores reales (S8).
 * @throws FormulaInvalida si el texto no se puede analizar o un dato de ejemplo no es un número.
 * @throws FormulaDivisionPorCero o FormulaResultadoInvalido si el cálculo con el ejemplo falla.
 */
export function probarFormula(texto: string, ejemplo: EjemploDeFormula): PruebaDeFormula {
  const arbol = analizarFormula(texto);
  const usos = usosDeFormula(arbol);
  const datos = {
    variables: numeros(ejemplo.variables, usos.variables),
    parametros: numeros(ejemplo.parametros, usos.parametros),
    conceptos: numeros(ejemplo.conceptos, usos.conceptos),
  };
  const faltantes = [
    ...usos.variables.filter((nombre) => !datos.variables.has(nombre)),
    ...usos.parametros.filter((clave) => !datos.parametros.has(clave)).map((clave) => `param.${clave}`),
    ...usos.conceptos.filter((codigo) => !datos.conceptos.has(codigo)),
  ];
  if (faltantes.length > 0) return { arbol, usos, faltantes, centavos: null };
  return { arbol, usos, faltantes, centavos: aCentavosDelResultado(evaluarFormula(arbol, datos)) };
}
