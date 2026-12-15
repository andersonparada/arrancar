import { describe, expect, it } from 'vitest';
import { FormulaDivisionPorCero, FormulaInvalida, FormulaResultadoInvalido } from '../errores-de-concepto.js';
import { probarFormula, type EjemploDeFormula } from './probar-formula.js';

const ejemplo = (
  datos: {
    variables?: Record<string, string>;
    parametros?: Record<string, string>;
    conceptos?: Record<string, string>;
  } = {},
): EjemploDeFormula => ({
  variables: new Map(Object.entries(datos.variables ?? {})),
  parametros: new Map(Object.entries(datos.parametros ?? {})),
  conceptos: new Map(Object.entries(datos.conceptos ?? {})),
});

const centavos = (texto: string, datos?: Parameters<typeof ejemplo>[0]) =>
  probarFormula(texto, ejemplo(datos)).centavos;

describe('evaluación de fórmulas', () => {
  it('el ejemplo del diseño: el 10 % del sueldo con tope de 500', () => {
    const formula = 'min(SUELDO * 0.10, 500)';

    expect(centavos(formula, { conceptos: { SUELDO: '3500.00' } })).toBe(35000n);
    expect(centavos(formula, { conceptos: { SUELDO: '6000' } })).toBe(50000n);
  });

  it('suma, resta, multiplica y divide en enteros escalados, sin errores de float', () => {
    expect(centavos('0.1 + 0.2')).toBe(30n);
    expect(
      centavos('salario_base / 30 * dias_pagados', { variables: { salario_base: '3000', dias_pagados: '15' } }),
    ).toBe(150000n);
    expect(centavos('10 / 3')).toBe(333n);
    expect(centavos('2 / 3')).toBe(67n);
  });

  it('redondea al centavo de forma que la mitad sube', () => {
    expect(centavos('0.005')).toBe(1n);
    expect(centavos('0.0049')).toBe(0n);
    expect(centavos('redondear(10 / 3, 0)')).toBe(300n);
    expect(centavos('redondear(2.345, 2) * 1')).toBe(235n);
  });

  it('max, min y varios valores', () => {
    expect(centavos('max(1, 7.5, 3)')).toBe(750n);
    expect(centavos('min(9, 7.5, 3)')).toBe(300n);
  });

  it('un parámetro legal entra por su clave', () => {
    const datos = { parametros: { bonificacion_incentivo_mensual: '250' } };

    expect(centavos('param.bonificacion_incentivo_mensual / 2', datos)).toBe(12500n);
  });

  it('si() usa solo la rama elegida: la otra no divide entre cero', () => {
    const formula = 'si(dias_pagados > 0, salario_base / dias_pagados, 0)';

    expect(centavos(formula, { variables: { salario_base: '300', dias_pagados: '0' } })).toBe(0n);
    expect(centavos(formula, { variables: { salario_base: '300', dias_pagados: '30' } })).toBe(1000n);
  });

  it.each([
    { operador: '>', a: '5', b: '5', esperado: 0n },
    { operador: '>=', a: '5', b: '5', esperado: 100n },
    { operador: '<', a: '4', b: '5', esperado: 100n },
    { operador: '<=', a: '6', b: '5', esperado: 0n },
    { operador: '=', a: '5', b: '5', esperado: 100n },
  ])('compara con $operador', ({ operador, a, b, esperado }) => {
    expect(centavos(`si(${a} ${operador} ${b}, 1, 0)`)).toBe(esperado);
  });

  it('afiliado_igss vale 1 o 0 y puede pagar distinto a quien no está afiliado', () => {
    const formula = 'si(afiliado_igss = 1, 100, 150)';

    expect(centavos(formula, { variables: { afiliado_igss: '1' } })).toBe(10000n);
    expect(centavos(formula, { variables: { afiliado_igss: '0' } })).toBe(15000n);
    expect(probarFormula(formula, ejemplo()).usos.variables).toEqual(['afiliado_igss']);
  });

  it('sin todos los datos no hay resultado y se dice cuáles faltan', () => {
    const prueba = probarFormula(
      'salario_base + SUELDO + param.irtra_pct',
      ejemplo({ variables: { salario_base: '1' } }),
    );

    expect(prueba.centavos).toBeNull();
    expect(prueba.faltantes).toEqual(['param.irtra_pct', 'SUELDO']);
  });

  it('dividir entre cero es un error de cálculo, no un monto', () => {
    expect(() => centavos('1 / (dias_pagados - 5)', { variables: { dias_pagados: '5' } })).toThrow(
      FormulaDivisionPorCero,
    );
  });

  it('un resultado negativo da formula_resultado_invalido y no se recorta', () => {
    expect(() => centavos('1 - 2')).toThrow(FormulaResultadoInvalido);
    expect(() => centavos('-0.001')).not.toThrow();
  });

  it('un resultado que no cabe en numeric(14,2) da formula_resultado_invalido', () => {
    expect(centavos('999999999999.99')).toBe(99999999999999n);
    expect(() => centavos('999999999999 + 1')).toThrow(FormulaResultadoInvalido);
    expect(() => centavos('999999999999 * 999999999999 * 999999999999 * 999999999999')).toThrow(
      FormulaResultadoInvalido,
    );
  });

  it('un dato de ejemplo que no es número se rechaza', () => {
    expect(() => centavos('salario_base', { variables: { salario_base: '1e9' } })).toThrow(FormulaInvalida);
    expect(() => centavos('salario_base', { variables: { salario_base: '-5' } })).toThrow(FormulaInvalida);
    expect(() => centavos('salario_base', { variables: { salario_base: '1.00001' } })).toThrow(FormulaInvalida);
  });

  it('los datos de ejemplo que la fórmula no usa se ignoran, también los nombres de ataque', () => {
    const variables = JSON.parse('{"salario_base":"10","__proto__":"1","constructor":"x"}') as Record<string, string>;
    const datos = { variables };

    expect(centavos('salario_base', datos)).toBe(1000n);
  });

  it('un código de concepto con nombre de ataque busca solo en el mapa', () => {
    expect(probarFormula('__PROTO__', ejemplo()).faltantes).toEqual(['__PROTO__']);
  });
});
