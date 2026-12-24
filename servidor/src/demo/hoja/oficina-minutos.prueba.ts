import { describe, expect, it } from 'vitest';
import { minutosDeLaOficina, type CifrasDeLaOficina } from './oficina-minutos.js';

const cierre = { banco: 3_300_000, resultado: 1_200_000, patrimonio: 3_700_000, patrimonioHoy: 3_700_000 };
const cifras: CifrasDeLaOficina = {
  ...{ mes: '2026-12', inicio: '2026-09-01', inicioDeB: '2026-09-01', corte: '2026-12-31', dia: '2027-01-04' },
  ...{ a: cierre, b: cierre, bancoDeC: 3_310_000, impuestos: { iva: 0, retenciones: 0, isr: 0 } },
  revision: {
    ...{ planilla: 1_020_734, numeroDePlanilla: '4-2026', diferencias: 0, comparadas: [], dteSinRegistrar: 3 },
    firmantes: { representante: null, contador: null },
  },
};
const texto = JSON.stringify(minutosDeLaOficina(cifras));

describe('los minutos de la oficina', () => {
  it('nombran cada empresa con su letra', () => {
    expect(texto).toContain('Mantenimientos Jocotal, S.A. (A), Servicios Llovizna, S.A. (B), Librería Madrugada (C)');
  });

  it('dan las cifras de B y C con sus fechas', () => {
    expect(texto).toContain('Servicios Llovizna, S.A. (B): banco al 04/01/2027 Q33,000.00');
    expect(texto).toContain('resultado del 01/09/2026 al 31/12/2026: Q12,000.00; patrimonio al 31/12/2026: Q37,000.00');
    expect(texto).toContain('Librería Madrugada (C): banco al 04/01/2027 Q33,100.00');
  });

  it('dicen cuál planilla elegir y que su partida se abre desde la ficha', () => {
    expect(texto).toContain('elija la ordinaria 4-2026, no la complementaria');
    expect(texto).toContain('en la misma ficha, «Ver partida»');
  });
});
