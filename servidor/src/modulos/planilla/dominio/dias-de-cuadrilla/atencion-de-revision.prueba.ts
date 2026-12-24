import { describe, expect, it } from 'vitest';
import { exigirQueSePagueComoExtra, precioDeLasHorasQueEsperan, type LaborConHoras } from './atencion-de-revision.js';

const hora = (horas: number, precio: string | null, precioPendiente = false): LaborConHoras => ({
  forma: 'hora',
  horas,
  precio,
  precioPendiente,
});

describe('pagar como horas extra', () => {
  it('solo las que pasan del máximo o las de labor peligrosa, y nunca en descanso o asueto', () => {
    expect(() => exigirQueSePagueComoExtra('horas_sobre_el_maximo', ['horas_sobre_el_maximo'])).not.toThrow();
    expect(() => exigirQueSePagueComoExtra('horas_extra_con_tareas', [])).toThrow(/como extra/);
    expect(() => exigirQueSePagueComoExtra('horas_en_labor_peligrosa', ['descanso_o_asueto'])).toThrow(/recargo/);
  });

  it('las horas que esperan son las del final y llevan el precio de su labor', () => {
    const labores = [hora(800, '20'), hora(500, '16')];

    expect(precioDeLasHorasQueEsperan(labores, { jornada: 800, esperan: 100 })).toBe('16');
    const dos = [hora(1000, '20'), hora(300, '16')];
    expect(precioDeLasHorasQueEsperan(dos, { jornada: 800, esperan: 400 })).toBe('20');
    expect(precioDeLasHorasQueEsperan([], { jornada: 800, esperan: 100 })).toBeNull();
  });

  it('sin el precio de esa labor no se sabe cuánto pagar', () => {
    const labores = [hora(1300, null, true)];

    expect(() => precioDeLasHorasQueEsperan(labores, { jornada: 800, esperan: 100 })).toThrow(/precio/);
  });
});
