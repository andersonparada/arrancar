import { describe, expect, it } from 'vitest';
import {
  faltaLoProducido,
  partesDeLaManana,
  precioDeLaHora,
  tarifaPorHora,
  unidadesSinSeparar,
} from './asueto-a-destajo.js';

describe('lo trabajado a destajo en asueto o descanso', () => {
  it('faltan las horas escritas a mano sin precio ni producción, solo a destajo', () => {
    const aMano = { origen: 'manual' as const, precio: null, producido: null };
    expect(faltaLoProducido(aMano, { aDestajo: true })).toBe(true);
    expect(faltaLoProducido(aMano, { aDestajo: false })).toBe(false);
    expect(faltaLoProducido({ ...aMano, producido: '20.00' }, { aDestajo: true })).toBe(false);
    expect(faltaLoProducido({ ...aMano, precio: '32.5000' }, { aDestajo: true })).toBe(false);
    expect(faltaLoProducido({ ...aMano, origen: 'dia_de_cuadrilla' }, { aDestajo: true })).toBe(false);
  });

  it('solo las unidades sin parte de un medio asueto quedan por separar', () => {
    const anotado = [
      { clase: 'unidades' as const, parteDelDia: null },
      { clase: 'unidades' as const, parteDelDia: '0.5000' },
      { clase: 'dias' as const, parteDelDia: null },
    ];
    expect(unidadesSinSeparar(anotado, 'mas_de_medio_dia')).toEqual([anotado[0]]);
    expect(unidadesSinSeparar(anotado, 'si')).toEqual([]);
    expect(unidadesSinSeparar(anotado, 'no')).toEqual([]);
  });

  it('las de la mañana suman medio día entre todas, y nada si ya se dijo', () => {
    expect(partesDeLaManana(1, false)).toEqual(['0.5000']);
    expect(partesDeLaManana(3, false)).toEqual(['0.1668', '0.1666', '0.1666']);
    expect(partesDeLaManana(2, true)).toEqual(['0.0000', '0.0000']);
  });

  it('la hora vale lo producido entre las horas, o la tarifa del día entre la jornada', () => {
    expect(precioDeLaHora(13000, 400)).toBe('32.5000');
    expect(tarifaPorHora('20', 'hora', 800)).toBe('20.0000');
    expect(tarifaPorHora('128', 'dia', 800)).toBe('16.0000');
  });
});
