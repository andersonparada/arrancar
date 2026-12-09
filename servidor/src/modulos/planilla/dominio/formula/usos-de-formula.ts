import { hijosDe, type NodoDeFormula } from './arbol.js';

/** Lo que una fórmula necesita para evaluarse. */
export interface UsosDeFormula {
  variables: string[];
  parametros: string[];
  conceptos: string[];
}

/**
 * Recorre el árbol (con pila, en el orden en que se escribe) y junta las variables, parámetros legales y códigos de
 * concepto que usa, sin repetir.
 */
export function usosDeFormula(raiz: NodoDeFormula): UsosDeFormula {
  const variables = new Set<string>();
  const parametros = new Set<string>();
  const conceptos = new Set<string>();
  const pendientes = [raiz];
  for (let nodo = pendientes.pop(); nodo !== undefined; nodo = pendientes.pop()) {
    if (nodo.tipo === 'variable') variables.add(nodo.nombre);
    if (nodo.tipo === 'parametro') parametros.add(nodo.clave);
    if (nodo.tipo === 'concepto') conceptos.add(nodo.codigo);
    pendientes.push(...[...hijosDe(nodo)].reverse());
  }
  return { variables: [...variables], parametros: [...parametros], conceptos: [...conceptos] };
}

/** Una fórmula que usa `afiliado_igss` puede pagar distinto a quien no está afiliado: la lista la marca (S8). */
export function usaAfiliacionLaFormula(raiz: NodoDeFormula): boolean {
  return usosDeFormula(raiz).variables.includes('afiliado_igss');
}
