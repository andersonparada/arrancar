import { describe, expect, it } from 'vitest';
import { provisionadoDeLaCadena, type LineaDeProvision } from './provisionado.js';

const suma = (concepto: LineaDeProvision['concepto'], monto: number, hasta: string): LineaDeProvision => ({
  concepto,
  efecto: 'suma',
  monto,
  hasta,
});
const cancela = (concepto: LineaDeProvision['concepto'], monto: number, hasta: string): LineaDeProvision => ({
  ...suma(concepto, monto, hasta),
  efecto: 'cancela',
});

describe('provisionado de la cadena de antigüedad (§23.4, §26.7)', () => {
  it('quien goza sus vacaciones cada año baja la provisión con cada goce', () => {
    const lineas = [
      suma('vacaciones', 100_000, '2025-12-31'),
      cancela('vacaciones', 100_000, '2026-03-31'),
      suma('vacaciones', 100_000, '2026-12-31'),
      cancela('vacaciones', 100_000, '2027-03-31'),
      suma('vacaciones', 50_000, '2027-06-30'),
    ];
    expect(provisionadoDeLaCadena({ lineas, desde: '2025-01-01' }).vacaciones).toBe(50_000);
  });

  it('una recontratación después de un finiquito pagado no hereda las provisiones de la relación anterior', () => {
    const lineas = [
      suma('aguinaldo', 80_000, '2024-06-30'),
      suma('vacaciones', 60_000, '2024-06-30'),
      cancela('aguinaldo', 80_000, '2024-07-15'),
      suma('aguinaldo', 10_000, '2026-02-28'),
    ];
    expect(provisionadoDeLaCadena({ lineas, desde: '2026-01-10' })).toEqual({
      aguinaldo: 10_000,
      bono_14: 0,
      vacaciones: 0,
    });
  });

  it('el saldo inicial suma sus tres provisiones solo si el armador se las pasa', () => {
    const alCorte = { aguinaldo: 30_000, bono_14: 20_000, vacaciones: 10_000 };
    const lineas = [suma('aguinaldo', 5_000, '2025-02-28')];
    expect(provisionadoDeLaCadena({ lineas, desde: '2023-01-01', alCorte })).toEqual({
      aguinaldo: 35_000,
      bono_14: 20_000,
      vacaciones: 10_000,
    });
    expect(provisionadoDeLaCadena({ lineas, desde: '2023-01-01' })).toEqual({
      aguinaldo: 5_000,
      bono_14: 0,
      vacaciones: 0,
    });
  });

  it('nunca baja de cero', () => {
    const lineas = [cancela('bono_14', 50_000, '2026-01-31')];
    expect(provisionadoDeLaCadena({ lineas, desde: '2025-01-01' }).bono_14).toBe(0);
  });
});
