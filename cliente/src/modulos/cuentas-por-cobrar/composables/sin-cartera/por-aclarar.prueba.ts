import { describe, expect, it, vi } from 'vitest';
import { alarmasPorAclarar, NADA_POR_ACLARAR, notaDeConsumidorFinal } from './por-aclarar';
import { avisoDePagosDuranteElApagado } from '../../textos-de-sin-cartera';

vi.mock('@/modulos/core/utilidades/formato', () => ({ formatearMonto: (v: string) => `Q ${v}` }));

describe('lo que no dice cómo se cobró', () => {
  it('sin nada que aclarar no dice nada', () => {
    expect(alarmasPorAclarar(NADA_POR_ACLARAR)).toEqual([]);
    expect(notaDeConsumidorFinal(NADA_POR_ACLARAR)).toBeNull();
  });

  it('una frase por grupo, en singular o plural', () => {
    const resumen = {
      ...NADA_POR_ACLARAR,
      facturas: { cantidad: 2, monto: '10.00' },
      notasDeCredito: { cantidad: 1, monto: '1.00' },
    };

    expect(alarmasPorAclarar(resumen)).toEqual([
      'Hay 2 facturas por Q 10.00 que no dicen cómo se cobraron.',
      'Hay 1 nota de crédito por Q 1.00 que no dice cómo se liquidó.',
    ]);
  });

  it('las notas de débito y de abono tienen su grupo; una sola nota de débito ya impide decir que no hay nada', () => {
    const debito = { ...NADA_POR_ACLARAR, notasDeDebito: { cantidad: 1, monto: '3.00' } };
    const varias = {
      ...NADA_POR_ACLARAR,
      notasDeCredito: { cantidad: 2, monto: '4.00' },
      notasDeAbono: { cantidad: 2, monto: '5.00' },
    };

    expect(alarmasPorAclarar(debito)).toEqual(['Hay 1 nota de débito por Q 3.00 que no dice cómo se cobró.']);
    expect(alarmasPorAclarar(varias)).toEqual([
      'Hay 2 notas de crédito por Q 4.00 que no dicen cómo se liquidaron.',
      'Hay 2 notas de abono por Q 5.00 que no dicen cómo se liquidaron.',
    ]);
  });

  it('el consumidor final va aparte', () => {
    const resumen = { ...NADA_POR_ACLARAR, consumidorFinal: { cantidad: 1, monto: '5.00' } };

    expect(alarmasPorAclarar(resumen)).toEqual([]);
    expect(notaDeConsumidorFinal(resumen)).toBe(
      'Además hay 1 documento de venta a consumidor final por Q 5.00 que no va a la cartera.',
    );
  });

  it('las notas que rebajan esas ventas se dicen sin sumarlas; solas, sale solo esa parte', () => {
    const notas = { ...NADA_POR_ACLARAR, notasAConsumidorFinal: { cantidad: 2, monto: '2.00' } };
    const conVentas = { ...notas, consumidorFinal: { cantidad: 3, monto: '9.00' } };

    expect(notaDeConsumidorFinal(conVentas)).toBe(
      'Además hay 3 documentos de venta a consumidor final por Q 9.00 que no van a la cartera, y 2 notas que los ' +
        'rebajan por Q 2.00.',
    );
    expect(notaDeConsumidorFinal(notas)).toBe('Además hay 2 notas que rebajan ventas a consumidor final por Q 2.00.');
  });
});

describe('aviso de lo pagado con la cartera apagada', () => {
  it('solo con Bancos habla del depósito que ya está', () => {
    expect(avisoDePagosDuranteElApagado(false)).not.toContain('Bancos');
    expect(avisoDePagosDuranteElApagado(true)).toContain('no registre otro depósito');
  });
});
