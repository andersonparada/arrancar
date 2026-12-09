import { FormulaDatoFaltante } from '../errores-de-concepto.js';
import type { Comparacion, NodoDeFormula } from './arbol.js';
import { acotar, dividir, ESCALA, multiplicar, redondearA } from './escala.js';

/**
 * Los datos con que se evalúa una fórmula, todos como enteros escalados a cuatro decimales. Van en `Map` y se
 * consultan solo con `get`: ninguna clave del texto de la fórmula llega a un acceso por propiedad de un objeto (S8).
 */
export interface DatosDeFormula {
  variables: ReadonlyMap<string, bigint>;
  parametros: ReadonlyMap<string, bigint>;
  /** El monto de otros conceptos, por su código. */
  conceptos: ReadonlyMap<string, bigint>;
}

type Tipo<T extends NodoDeFormula['tipo']> = Extract<NodoDeFormula, { tipo: T }>;

/** Recorre el árbol y calcula; `si()` evalúa solo la rama elegida. */
class Evaluador {
  constructor(private readonly datos: DatosDeFormula) {}

  evaluar(nodo: NodoDeFormula): bigint {
    return acotar(this.calcular(nodo));
  }

  private calcular(nodo: NodoDeFormula): bigint {
    switch (nodo.tipo) {
      case 'numero':
        return BigInt(nodo.escalado);
      case 'variable':
        return this.dato(this.datos.variables, nodo.nombre);
      case 'parametro':
        return this.dato(this.datos.parametros, nodo.clave);
      case 'concepto':
        return this.dato(this.datos.conceptos, nodo.codigo);
      case 'operacion':
        return this.operacion(nodo);
      case 'llamada':
        return this.llamada(nodo);
      case 'si':
        return this.si(nodo);
    }
  }

  private dato(origen: ReadonlyMap<string, bigint>, nombre: string): bigint {
    const valor = origen.get(nombre);
    if (valor === undefined) throw new FormulaDatoFaltante(nombre);
    return valor;
  }

  private operacion(nodo: Tipo<'operacion'>): bigint {
    const a = this.evaluar(nodo.izquierda);
    const b = this.evaluar(nodo.derecha);
    if (nodo.operador === '+') return a + b;
    if (nodo.operador === '-') return a - b;
    return nodo.operador === '*' ? multiplicar(a, b) : dividir(a, b);
  }

  private llamada(nodo: Tipo<'llamada'>): bigint {
    const valores = nodo.argumentos.map((argumento) => this.evaluar(argumento));
    if (nodo.funcion === 'redondear') return redondearA(valores[0] ?? 0n, Number((valores[1] ?? 0n) / ESCALA));
    const menor = nodo.funcion === 'min';
    const elegir = (a: bigint, b: bigint) => ((menor ? b < a : b > a) ? b : a);
    return valores.reduce(elegir);
  }

  private si({ condicion, entonces, sino }: Tipo<'si'>): bigint {
    return this.cumple(condicion) ? this.evaluar(entonces) : this.evaluar(sino);
  }

  private cumple({ operador, izquierda, derecha }: Comparacion): boolean {
    const a = this.evaluar(izquierda);
    const b = this.evaluar(derecha);
    switch (operador) {
      case '>':
        return a > b;
      case '>=':
        return a >= b;
      case '<':
        return a < b;
      case '<=':
        return a <= b;
      case '=':
        return a === b;
    }
  }
}

/**
 * El valor de la fórmula como entero escalado, sin redondear a centavos todavía (para eso, `aCentavosDelResultado`).
 * @throws FormulaDatoFaltante si falta un dato.
 * @throws FormulaDivisionPorCero si divide entre cero.
 * @throws FormulaResultadoInvalido si un valor se sale de todo rango.
 */
export function evaluarFormula(arbol: NodoDeFormula, datos: DatosDeFormula): bigint {
  return new Evaluador(datos).evaluar(arbol);
}
