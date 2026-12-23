import { describe, expect, it } from 'vitest';
import { avisosDeSaldoInicial, textoDeCorteDistinto } from './avisos-de-saldo-inicial.js';

const base = { compras: [], fechaDeInicio: '2027-01-01', fechaDeCorte: '2026-12-31', cosechasSinCosto: 0 };

describe('avisos del saldo inicial', () => {
  it('sin nada que decir no hay avisos', () => {
    expect(avisosDeSaldoInicial(base)).toEqual([]);
  });

  it('salen en orden: compras del ciclo, de la bolsa, corte y cosechas sin costo', () => {
    const avisos = avisosDeSaldoInicial({
      ...base,
      fechaDeCorte: '2026-12-15',
      cosechasSinCosto: 2,
      compras: [
        { destino: 'ciclo', monto: '800.00' },
        { destino: 'bolsa', monto: '800.00' },
        { destino: 'bolsa', monto: '300.00' },
      ],
    });

    expect(avisos.map(({ codigo }) => codigo)).toEqual([
      'compras_anteriores_en_ciclo_con_saldo',
      'compras_anteriores_en_bolsa_comun',
      'corte_distinto_del_dia_anterior',
      'cosechas_sin_costo',
    ]);
    expect(avisos[0]!.mensaje).toBe(
      'Este ciclo ya tiene 1 compra de antes del 01/01/2027 cargada aparte, por Q 800.00. No la sume también en el saldo inicial.',
    );
    expect(avisos[1]!.mensaje).toBe(
      'A la bolsa común de la localidad entraron 2 compras de antes del 01/01/2027, por Q 1,100.00. No las sume también en el saldo inicial.',
    );
    expect(avisos[3]!.mensaje).toContain('2 cosechas que entraron a la bodega en Q0.00. Para que lleven');
  });

  it('el corte distinto nombra los días que faltan, o el único día', () => {
    expect(textoDeCorteDistinto('2026-12-15', '2027-01-01')).toContain('Si del 16/12/2026 al 31/12/2026 el ciclo');
    expect(textoDeCorteDistinto('2026-12-30', '2027-01-01')).toContain('Si el 31/12/2026 el ciclo');
  });
});
