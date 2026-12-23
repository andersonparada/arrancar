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

  it('el consumidor final va aparte', () => {
    const resumen = { ...NADA_POR_ACLARAR, consumidorFinal: { cantidad: 1, monto: '5.00' } };

    expect(alarmasPorAclarar(resumen)).toEqual([]);
    expect(notaDeConsumidorFinal(resumen)).toContain('1 venta a consumidor final');
  });
});

describe('aviso de lo pagado con la cartera apagada', () => {
  it('solo con Bancos habla del depósito que ya está', () => {
    expect(avisoDePagosDuranteElApagado(false)).not.toContain('Bancos');
    expect(avisoDePagosDuranteElApagado(true)).toContain('no registre otro depósito');
  });
});
