import { FormulaInvalida } from '../errores-de-concepto.js';
import type { Comparacion, NodoDeFormula, OperadorAritmetico, OperadorDeComparacion } from './arbol.js';
import { medirArbol } from './arbol.js';
import { aEscalado } from './escala.js';
import { fichasDe, type Ficha } from './lexico.js';
import {
  CODIGO_DE_CONCEPTO,
  LIMITES_DE_FORMULA,
  OPERADORES_DE_COMPARACION,
  PARAMETROS_DE_FORMULA,
  esFuncionDeFormula,
  esVariableDeFormula,
} from './vocabulario.js';

const PREFIJO_DE_PARAMETRO = 'param.';

/** Descenso recursivo; corta por nodos y por anidamiento **mientras** analiza (S8). */
class Analizador {
  private posicion = 0;
  private nodos = 0;
  private nivel = 0;

  constructor(private readonly fichas: Ficha[]) {}

  /** @throws FormulaInvalida si sobran fichas o el árbol pasa de la profundidad. */
  raiz(): NodoDeFormula {
    const arbol = this.expresion();
    if (this.actual.tipo !== 'fin') this.fallar(`No se esperaba «${this.actual.texto}»`);
    if (medirArbol(arbol).profundidad > LIMITES_DE_FORMULA.profundidad) {
      throw new FormulaInvalida(`La fórmula es demasiado profunda (hasta ${LIMITES_DE_FORMULA.profundidad} niveles).`);
    }
    return arbol;
  }

  private get actual(): Ficha {
    return this.fichas[Math.min(this.posicion, this.fichas.length - 1)] as Ficha;
  }

  private fallar(mensaje: string): never {
    throw new FormulaInvalida(`${mensaje} (posición ${this.actual.posicion + 1}).`);
  }

  private nuevo(nodo: NodoDeFormula): NodoDeFormula {
    this.nodos += 1;
    if (this.nodos > LIMITES_DE_FORMULA.nodos) {
      throw new FormulaInvalida(`La fórmula admite hasta ${LIMITES_DE_FORMULA.nodos} elementos.`);
    }
    return nodo;
  }

  private esSimbolo(texto: string): boolean {
    return this.actual.tipo === 'simbolo' && this.actual.texto === texto;
  }

  private exigir(texto: string): void {
    if (!this.esSimbolo(texto)) this.fallar(`Se esperaba «${texto}»`);
    this.posicion += 1;
  }

  private anidado<T>(accion: () => T): T {
    this.nivel += 1;
    if (this.nivel > LIMITES_DE_FORMULA.profundidad) {
      throw new FormulaInvalida(`La fórmula anida más de ${LIMITES_DE_FORMULA.profundidad} niveles.`);
    }
    try {
      return accion();
    } finally {
      this.nivel -= 1;
    }
  }

  private operacion(operadores: string, siguiente: () => NodoDeFormula): NodoDeFormula {
    let izquierda = siguiente();
    while (this.actual.tipo === 'simbolo' && operadores.includes(this.actual.texto)) {
      const operador = this.actual.texto as OperadorAritmetico;
      this.posicion += 1;
      izquierda = this.nuevo({ tipo: 'operacion', operador, izquierda, derecha: siguiente() });
    }
    return izquierda;
  }

  private expresion = (): NodoDeFormula => this.operacion('+-', this.termino);

  private termino = (): NodoDeFormula => this.operacion('*/', this.unario);

  private unario = (): NodoDeFormula => {
    if (!this.esSimbolo('-')) return this.primario();
    this.posicion += 1;
    const cero = this.nuevo({ tipo: 'numero', escalado: '0' });
    const valor = this.anidado(this.unario);
    return this.nuevo({ tipo: 'operacion', operador: '-', izquierda: cero, derecha: valor });
  };

  private primario(): NodoDeFormula {
    const ficha = this.actual;
    if (ficha.tipo === 'numero') return this.numero(ficha);
    if (ficha.tipo === 'palabra') return this.palabra(ficha);
    if (!this.esSimbolo('(')) this.fallar('Se esperaba un número, un dato o «(»');
    this.posicion += 1;
    const dentro = this.anidado(this.expresion);
    this.exigir(')');
    return dentro;
  }

  private numero(ficha: Ficha): NodoDeFormula {
    const escalado = aEscalado(ficha.texto);
    if (escalado === null) this.fallar(`«${ficha.texto}» no es un número válido (hasta 4 decimales)`);
    this.posicion += 1;
    return this.nuevo({ tipo: 'numero', escalado: String(escalado) });
  }

  private palabra(ficha: Ficha): NodoDeFormula {
    this.posicion += 1;
    const texto = ficha.texto;
    if (esFuncionDeFormula(texto) || texto === 'si') return this.anidado(() => this.llamada(texto));
    if (texto.startsWith(PREFIJO_DE_PARAMETRO)) return this.parametro(texto);
    if (esVariableDeFormula(texto)) return this.nuevo({ tipo: 'variable', nombre: texto });
    if (CODIGO_DE_CONCEPTO.test(texto)) return this.nuevo({ tipo: 'concepto', codigo: texto });
    this.posicion -= 1;
    return this.fallar(`«${texto}» no es una variable, un parámetro ni un código de concepto`);
  }

  private parametro(texto: string): NodoDeFormula {
    const clave = texto.slice(PREFIJO_DE_PARAMETRO.length);
    if (!PARAMETROS_DE_FORMULA.includes(clave)) throw new FormulaInvalida(`El parámetro «${clave}» no existe.`);
    return this.nuevo({ tipo: 'parametro', clave });
  }

  private llamada(nombre: string): NodoDeFormula {
    this.exigir('(');
    const nodo = nombre === 'si' ? this.si() : this.funcion(nombre);
    this.exigir(')');
    return nodo;
  }

  private si(): NodoDeFormula {
    const condicion = this.comparacion();
    this.exigir(',');
    const entonces = this.expresion();
    this.exigir(',');
    return this.nuevo({ tipo: 'si', condicion, entonces, sino: this.expresion() });
  }

  private comparacion(): Comparacion {
    const izquierda = this.expresion();
    const operador = this.actual.texto as OperadorDeComparacion;
    if (this.actual.tipo !== 'simbolo' || !OPERADORES_DE_COMPARACION.includes(operador)) {
      this.fallar('Se esperaba una comparación (>, >=, <, <= o =)');
    }
    this.posicion += 1;
    return { operador, izquierda, derecha: this.expresion() };
  }

  private funcion(nombre: string): NodoDeFormula {
    const argumentos = [this.expresion()];
    while (this.esSimbolo(',')) {
      this.posicion += 1;
      argumentos.push(this.expresion());
    }
    const funcion = nombre as 'min' | 'max' | 'redondear';
    this.exigirArgumentos(funcion, argumentos);
    return this.nuevo({ tipo: 'llamada', funcion, argumentos });
  }

  private exigirArgumentos(funcion: string, argumentos: NodoDeFormula[]): void {
    if (funcion !== 'redondear') {
      if (argumentos.length < 2) this.fallar(`«${funcion}» pide al menos dos valores`);
      return;
    }
    const decimales = argumentos[1];
    const valido =
      argumentos.length === 2 &&
      decimales?.tipo === 'numero' &&
      ['0', '10000', '20000', '30000', '40000'].includes(decimales.escalado);
    if (!valido) this.fallar('«redondear» pide un valor y los decimales (un entero de 0 a 4)');
  }
}

/**
 * Convierte el texto de una fórmula en su árbol. Nada se evalúa con `eval` ni `Function`: el árbol solo lo recorre el
 * evaluador del dominio.
 * @throws FormulaInvalida si no cumple la gramática, un límite o una lista cerrada.
 */
export function analizarFormula(texto: string): NodoDeFormula {
  return new Analizador(fichasDe(texto)).raiz();
}
