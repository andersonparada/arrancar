import { TOPE_DE_CONCEPTOS } from '../datos-de-concepto.js';
import type { Referencia } from '../ciclos-de-conceptos.js';
import { FormulaConCiclo } from '../errores-de-concepto.js';
import type { NodoDeFormula } from './arbol.js';
import { usosDeFormula } from './usos-de-formula.js';

/** Un concepto de la empresa visto desde las fórmulas: su código y, si la tiene, su fórmula. */
export interface ConceptoConFormula {
  id: string;
  codigo: string;
  formula: NodoDeFormula | null;
}

/** Las referencias que nacen de las fórmulas: el concepto con fórmula usa a los conceptos cuyo código nombra. */
export function referenciasDeFormulas(conceptos: readonly ConceptoConFormula[]): Referencia[] {
  const idPorCodigo = new Map(conceptos.map(({ id, codigo }) => [codigo, id]));
  return conceptos.flatMap(({ id, formula }) => {
    if (formula === null) return [];
    return usosDeFormula(formula).conceptos.flatMap((codigo) => {
      const base = idPorCodigo.get(codigo);
      return base === undefined ? [] : [{ concepto: id, base }];
    });
  });
}

/**
 * El orden en que se calculan los conceptos: cada uno después de los que usa (orden topológico). Sale del grafo de
 * referencias, no de un número que el usuario ponga; a igualdad, se respeta el orden de `ids`.
 * @throws FormulaConCiclo si las referencias cierran un círculo.
 * @throws Error si son más conceptos que el tope de la empresa.
 */
export function ordenDeCalculo(ids: readonly string[], referencias: readonly Referencia[]): string[] {
  if (ids.length > TOPE_DE_CONCEPTOS) throw new Error(`Una empresa admite hasta ${TOPE_DE_CONCEPTOS} conceptos.`);
  const pendientes = new Map(ids.map((id) => [id, new Set<string>()]));
  for (const { concepto, base } of referencias) pendientes.get(concepto)?.add(base);
  const orden: string[] = [];
  while (pendientes.size > 0) {
    const listos = [...pendientes].filter(([, usa]) => [...usa].every((base) => !pendientes.has(base)));
    if (listos.length === 0) throw new FormulaConCiclo();
    for (const [id] of listos) {
      orden.push(id);
      pendientes.delete(id);
    }
  }
  return orden;
}
