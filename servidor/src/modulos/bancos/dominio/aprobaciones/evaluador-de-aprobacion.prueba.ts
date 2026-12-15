import { describe, expect, it } from 'vitest';
import { EvaluadorDeAprobacion, type ReglasDeAprobacion } from './evaluador-de-aprobacion.js';
import { NivelesDeAprobacion } from './niveles-de-aprobacion.js';

function evaluador(cambios: Partial<ReglasDeAprobacion> = {}): EvaluadorDeAprobacion {
  return new EvaluadorDeAprobacion({
    cheques: true,
    notasDeDebito: true,
    transferencias: true,
    acumularPor: 'dia',
    niveles: NivelesDeAprobacion.desde([
      { desdeCentavos: 500_000, aprobadores: 1 },
      { desdeCentavos: 5_000_000, aprobadores: 2 },
    ]),
    ...cambios,
  });
}

describe('EvaluadorDeAprobacion.podriaPedirla', () => {
  it('un tipo apagado no pide aprobación', () => {
    const apagado = evaluador({ cheques: false, notasDeDebito: false, transferencias: false });
    expect(apagado.podriaPedirla({ tipo: 'cheque', pideElConcepto: true })).toBe(false);
    expect(apagado.podriaPedirla({ tipo: 'nota_de_debito', pideElConcepto: true })).toBe(false);
    expect(apagado.podriaPedirla({ tipo: 'transferencia', pideElConcepto: true })).toBe(false);
  });

  it('un tipo encendido sí', () => {
    expect(evaluador().podriaPedirla({ tipo: 'cheque', pideElConcepto: false })).toBe(true);
    expect(evaluador().podriaPedirla({ tipo: 'transferencia', pideElConcepto: false })).toBe(true);
  });

  it('una nota de débito con un concepto que no la pide (cargo del banco) no pasa por aprobación', () => {
    expect(evaluador().podriaPedirla({ tipo: 'nota_de_debito', pideElConcepto: false })).toBe(false);
    expect(evaluador().podriaPedirla({ tipo: 'nota_de_debito', pideElConcepto: true })).toBe(true);
  });
});

describe('EvaluadorDeAprobacion.decidir', () => {
  it('el umbral exacto pide una persona y un centavo menos, ninguna', () => {
    expect(evaluador().decidir({ montoCentavos: 500_000, previoCentavos: 0 }).aprobadores).toBe(1);
    expect(evaluador().decidir({ montoCentavos: 499_999, previoCentavos: 0 }).aprobadores).toBe(0);
  });

  it('tres cheques de Q20,000 al mismo beneficiario el mismo día suman Q60,000 y piden dos personas', () => {
    const decision = evaluador().decidir({ montoCentavos: 2_000_000, previoCentavos: 4_000_000 });
    expect(decision).toEqual({
      aprobadores: 2,
      nivel: 2,
      acumuladoCentavos: 6_000_000,
      montoEnQuetzalesCentavos: 2_000_000,
    });
  });

  it('con dos niveles, el monto de nivel uno queda en una persona', () => {
    expect(evaluador().decidir({ montoCentavos: 2_000_000, previoCentavos: 0 })).toMatchObject({
      aprobadores: 1,
      nivel: 1,
    });
  });
});

describe('EvaluadorDeAprobacion.periodo', () => {
  it('sigue la variable de acumulación', () => {
    expect(evaluador().periodo('2026-11-24')).toEqual({ desde: '2026-11-24', hasta: '2026-11-24' });
    expect(evaluador({ acumularPor: 'semana' }).periodo('2026-11-24')).toEqual({
      desde: '2026-11-23',
      hasta: '2026-11-29',
    });
    expect(evaluador({ acumularPor: 'no' }).periodo('2026-11-24')).toBeNull();
  });
});
