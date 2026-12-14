import { describe, expect, it } from 'vitest';
import { FormulaInvalida } from '../errores-de-concepto.js';
import { analizarFormula } from './analizador.js';
import { medirArbol } from './arbol.js';
import { usosDeFormula } from './usos-de-formula.js';

describe('analizador de fórmulas', () => {
  it('lee un número con sus decimales como entero escalado', () => {
    expect(analizarFormula('0.10')).toEqual({ tipo: 'numero', escalado: '1000' });
    expect(analizarFormula('500')).toEqual({ tipo: 'numero', escalado: '5000000' });
  });

  it('la multiplicación liga más que la suma y la resta es de izquierda a derecha', () => {
    const arbol = analizarFormula('1 + 2 * 3 - 4');

    expect(arbol).toMatchObject({
      tipo: 'operacion',
      operador: '-',
      izquierda: { tipo: 'operacion', operador: '+', derecha: { tipo: 'operacion', operador: '*' } },
    });
  });

  it('los paréntesis cambian la precedencia', () => {
    expect(analizarFormula('(1 + 2) * 3')).toMatchObject({
      operador: '*',
      izquierda: { operador: '+' },
    });
  });

  it('distingue variables, parámetros legales y códigos de concepto', () => {
    const arbol = analizarFormula('salario_base * SUELDO + param.bonificacion_incentivo_mensual');

    expect(usosDeFormula(arbol)).toEqual({
      variables: ['salario_base'],
      parametros: ['bonificacion_incentivo_mensual'],
      conceptos: ['SUELDO'],
    });
  });

  it('lee min, max, redondear y si con sus comparaciones', () => {
    expect(analizarFormula('min(SUELDO * 0.10, 500)')).toMatchObject({ tipo: 'llamada', funcion: 'min' });
    expect(analizarFormula('max(1, 2, 3)')).toMatchObject({ funcion: 'max' });
    expect(analizarFormula('redondear(salario_base / 3, 2)')).toMatchObject({ funcion: 'redondear' });
    for (const operador of ['>', '>=', '<', '<=', '=']) {
      const arbol = analizarFormula(`si(horas_extra ${operador} 8, 1, 2)`);
      expect(arbol).toMatchObject({ tipo: 'si', condicion: { operador } });
    }
  });

  it('el menos unario es una resta desde cero', () => {
    expect(analizarFormula('-salario_base')).toMatchObject({
      operador: '-',
      izquierda: { tipo: 'numero', escalado: '0' },
    });
  });

  it.each([
    ['vacía', ''],
    ['sobra algo', '1 2'],
    ['paréntesis sin cerrar', '(1 + 2'],
    ['operador suelto', '1 +'],
    ['variable que no existe', 'salario_extra * 2'],
    ['parámetro que no existe', 'param.otra_cosa'],
    ['concepto en minúsculas', 'sueldo * 2'],
    ['más de 4 decimales', '0.12345'],
    ['número sin decimales tras el punto', '5.'],
    ['carácter no permitido', 'salario_base ^ 2'],
    ['llamada a una función no permitida', 'eval(1)'],
    ['comilla', "'a'"],
    ['acceso a propiedad', 'salario_base.constructor'],
    ['min con un solo valor', 'min(1)'],
    ['redondear sin los decimales', 'redondear(1)'],
    ['redondear con decimales fuera de 0 a 4', 'redondear(1, 5)'],
    ['redondear con decimales que no son número', 'redondear(1, salario_base)'],
    ['si sin comparación', 'si(1, 2, 3)'],
    ['si con una rama de menos', 'si(1 > 0, 2)'],
    ['comparación fuera de si', '1 > 0'],
  ])('rechaza %s', (_caso, texto) => {
    expect(() => analizarFormula(texto)).toThrow(FormulaInvalida);
  });

  it('el código de concepto no pasa de 16 caracteres ni se acepta uno de otra forma', () => {
    expect(() => analizarFormula('__PROTO__')).not.toThrow();
    expect(() => analizarFormula('ABCDEFGHIJKLMNOPQ')).toThrow(FormulaInvalida);
  });

  it('nombres que sirven de ataque a objetos se tratan como códigos o se rechazan, nunca como propiedades', () => {
    expect(() => analizarFormula('constructor')).toThrow(FormulaInvalida);
    expect(() => analizarFormula('__proto__')).toThrow(FormulaInvalida);
    expect(() => analizarFormula('param.__proto__')).toThrow(FormulaInvalida);
  });
});

describe('límites de la fórmula (S8)', () => {
  it('rechaza un texto de más de 300 caracteres antes de leerlo', () => {
    expect(() => analizarFormula(`1${' '.repeat(300)}`)).toThrow(FormulaInvalida);
    expect(() => analizarFormula(`1${' '.repeat(299)}`)).not.toThrow();
  });

  it('rechaza más de 64 nodos', () => {
    const treinta = Array.from({ length: 33 }, () => '1').join('+');

    expect(() => analizarFormula(treinta)).toThrow(FormulaInvalida);
  });

  it('acepta justo 64 nodos si la profundidad lo permite', () => {
    const argumentos = Array.from({ length: 63 }, () => '1').join(',');

    expect(medirArbol(analizarFormula(`max(${argumentos})`)).nodos).toBe(64);
    expect(() => analizarFormula(`max(${argumentos},1)`)).toThrow(FormulaInvalida);
  });

  it('rechaza una anidación de paréntesis de más de 8 niveles mientras analiza', () => {
    const honda = `${'('.repeat(9)}1${')'.repeat(9)}`;

    expect(() => analizarFormula(honda)).toThrow(FormulaInvalida);
    expect(() => analizarFormula(`${'('.repeat(8)}1${')'.repeat(8)}`)).not.toThrow();
  });

  it('rechaza un árbol de más de 8 niveles aunque no anide paréntesis', () => {
    expect(() => analizarFormula('1+1+1+1+1+1+1+1')).not.toThrow();
    expect(() => analizarFormula('1+1+1+1+1+1+1+1+1')).toThrow(FormulaInvalida);
  });

  it('muchos menos unarios seguidos no agotan la pila', () => {
    expect(() => analizarFormula(`${'-'.repeat(250)}1`)).toThrow(FormulaInvalida);
  });

  it('un texto malicioso de retroceso no se queda calculando', () => {
    const inicio = Date.now();

    expect(() => analizarFormula(`${'('.repeat(100)}${'a'.repeat(190)}`)).toThrow(FormulaInvalida);
    expect(Date.now() - inicio).toBeLessThan(500);
  });
});
