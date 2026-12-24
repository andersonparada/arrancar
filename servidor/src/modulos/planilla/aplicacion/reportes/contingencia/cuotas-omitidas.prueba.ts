import { describe, expect, it } from 'vitest';
import { cuotasDeLaEmpresaNoInscrita, cuotasDeQuienNoTieneIgss } from './cuotas-omitidas.js';
import type { ReciboSinCotizar } from './hechos-de-contingencia.js';

const TASAS = { igssLaboralPct: '4.8300', igssPatronalPct: '10.6700', irtraPct: '1.0000', intecapPct: '1.0000' };

const recibo = (cambios: Partial<ReciboSinCotizar> = {}): ReciboSinCotizar => ({
  trabajadorId: 't1',
  afiliado: false,
  base: 250_000,
  aplicaIrtra: true,
  aplicaIntecap: true,
  ...TASAS,
  ...cambios,
});

describe('cuotas omitidas de la contingencia', () => {
  it('quien no tiene IGSS da lo mismo que el cálculo a mano con las tasas vigentes, redondeando cada cuota', () => {
    const cuotas = cuotasDeQuienNoTieneIgss([recibo(), recibo({ base: 100_001 })]);

    // 2,500.00 y 1,000.01: 4.83 % + 10.67 % + 1 % + 1 % = 17.5 %, cada cuota redondeada a centavos.
    const aMano = (base: number) =>
      Math.round((base * 4.83) / 100) +
      Math.round((base * 10.67) / 100) +
      Math.round((base * 1) / 100) +
      Math.round((base * 1) / 100);
    expect(cuotas.get('t1')).toBe(aMano(250_000) + aMano(100_001));
  });

  it('sin INTECAP no se suma, y los afiliados de una empresa sin inscribir se cuentan aparte', () => {
    const recibos = [recibo({ aplicaIntecap: false }), recibo({ trabajadorId: 't2', afiliado: true })];

    expect(cuotasDeQuienNoTieneIgss(recibos).get('t1')).toBe(12_075 + 26_675 + 2_500);
    expect(cuotasDeQuienNoTieneIgss(recibos).has('t2')).toBe(false);
    expect(cuotasDeLaEmpresaNoInscrita(recibos)).toBe(12_075 + 26_675 + 2_500 + 2_500);
  });

  it('sin IRTRA no se suma en lo omitido', () => {
    const recibos = [recibo({ aplicaIrtra: false })];

    expect(cuotasDeQuienNoTieneIgss(recibos).get('t1')).toBe(12_075 + 26_675 + 2_500);
  });
});
