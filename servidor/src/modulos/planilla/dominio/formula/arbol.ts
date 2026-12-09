import type { FUNCIONES_DE_FORMULA, OPERADORES_DE_COMPARACION } from './vocabulario.js';

export type OperadorAritmetico = '+' | '-' | '*' | '/';
export type OperadorDeComparacion = (typeof OPERADORES_DE_COMPARACION)[number];
export type FuncionDeFormula = (typeof FUNCIONES_DE_FORMULA)[number];

export interface Comparacion {
  operador: OperadorDeComparacion;
  izquierda: NodoDeFormula;
  derecha: NodoDeFormula;
}

/**
 * El árbol de una fórmula acotada. Los números van como enteros escalados a cuatro decimales (`"1000"` es 0.1000), en
 * texto para que el JSON no pase por `float`.
 */
export type NodoDeFormula =
  | { tipo: 'numero'; escalado: string }
  | { tipo: 'variable'; nombre: string }
  | { tipo: 'concepto'; codigo: string }
  | { tipo: 'parametro'; clave: string }
  | { tipo: 'operacion'; operador: OperadorAritmetico; izquierda: NodoDeFormula; derecha: NodoDeFormula }
  | { tipo: 'llamada'; funcion: FuncionDeFormula; argumentos: NodoDeFormula[] }
  | { tipo: 'si'; condicion: Comparacion; entonces: NodoDeFormula; sino: NodoDeFormula };

/** Los hijos directos de un nodo, en el orden en que se escriben. */
export function hijosDe(nodo: NodoDeFormula): NodoDeFormula[] {
  switch (nodo.tipo) {
    case 'operacion':
      return [nodo.izquierda, nodo.derecha];
    case 'llamada':
      return nodo.argumentos;
    case 'si':
      return [nodo.condicion.izquierda, nodo.condicion.derecha, nodo.entonces, nodo.sino];
    default:
      return [];
  }
}

/** Cuántos nodos y qué tan hondo es el árbol; recorrido con pila, sin recursión. */
export function medirArbol(raiz: NodoDeFormula): { nodos: number; profundidad: number } {
  const pendientes: Array<{ nodo: NodoDeFormula; nivel: number }> = [{ nodo: raiz, nivel: 1 }];
  let nodos = 0;
  let profundidad = 0;
  for (let actual = pendientes.pop(); actual !== undefined; actual = pendientes.pop()) {
    nodos += 1;
    profundidad = Math.max(profundidad, actual.nivel);
    for (const hijo of hijosDe(actual.nodo)) pendientes.push({ nodo: hijo, nivel: actual.nivel + 1 });
  }
  return { nodos, profundidad };
}
