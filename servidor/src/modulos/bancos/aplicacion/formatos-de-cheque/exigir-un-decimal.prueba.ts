import { describe, expect, it } from 'vitest';
import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import { exigirUnDecimal } from './exigir-un-decimal.js';
import { formatoDeFabrica, resolverFormato, resolverFormatoGuardado } from './resolucion-de-formato.js';

describe('exigir un decimal al guardar', () => {
  it('acepta medidas de un decimal, enteras o de flotante impreciso', () => {
    expect(() =>
      exigirUnDecimal({ beneficiario: { xMm: 30.1, yMm: 40, anchoMm: 0.3 }, desplazamiento: { xMm: -1.5 } }),
    ).not.toThrow();
  });

  it('rechaza dos decimales y dice en qué campo', () => {
    expect(() => exigirUnDecimal({ beneficiario: { xMm: 30.25 } })).toThrow(FormatoDeChequeInvalido);
    expect(() => exigirUnDecimal({ beneficiario: { xMm: 30.25 } })).toThrow(/un decimal/);
  });
});

describe('leer un formato guardado con dos decimales', () => {
  const guardado = { nombre: 'X', base: formatoDeFabrica('cheque_suelto'), ajustes: { beneficiario: { xMm: 30.25 } } };

  it('no queda dañado y se imprime con la medida tal como está', () => {
    expect(resolverFormatoGuardado(guardado).beneficiario).toMatchObject({ xMm: 30.25 });
    expect(resolverFormato(formatoDeFabrica('cheque_suelto'), guardado.ajustes).beneficiario).toMatchObject({
      xMm: 30.25,
    });
  });
});
