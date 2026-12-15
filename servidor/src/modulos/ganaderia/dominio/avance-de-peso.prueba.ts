import { describe, expect, it } from 'vitest';
import { avanceDelLote, ultimoPesoDe } from './avance-de-peso.js';

describe('último peso', () => {
  it('sin pesajes todo es nulo', () => {
    expect(ultimoPesoDe([])).toEqual({ fecha: null, pesoKg: null, gananciaDiariaKg: null });
  });

  it('con un solo pesaje hay peso pero no ganancia', () => {
    expect(ultimoPesoDe([{ fecha: '2026-10-01', pesoKg: 200 }])).toEqual({
      fecha: '2026-10-01',
      pesoKg: 200,
      gananciaDiariaKg: null,
    });
  });

  it('la ganancia sale del último pesaje y el más cercano a 7 días o más', () => {
    const puntos = [
      { fecha: '2026-10-05', pesoKg: 203 },
      { fecha: '2026-10-11', pesoKg: 209 },
      { fecha: '2026-10-12', pesoKg: 210 },
    ];
    expect(ultimoPesoDe(puntos)).toMatchObject({ pesoKg: 210, gananciaDiariaKg: 1 });
  });
});

describe('avance del lote', () => {
  const puntos = [
    { fecha: '2026-10-01', pesoKg: 300 },
    { fecha: '2026-10-11', pesoKg: 309 },
  ];

  it('compara el peso y la ganancia con las metas y proyecta los días', () => {
    const avance = avanceDelLote(puntos, { pesoMetaKg: '450', gdpMetaKg: '1.2' });

    expect(avance.porcentajeDeLaMetaDePeso).toBe(68.67);
    expect(avance.porcentajeDeLaMetaDeGanancia).toBe(75);
    expect(avance.proyeccion).toEqual({ dias: 157, fecha: '2027-03-17' });
  });

  it('sin metas solo informa lo real', () => {
    const avance = avanceDelLote(puntos, { pesoMetaKg: null, gdpMetaKg: null });

    expect(avance).toMatchObject({ pesoKg: 309, gananciaDiariaKg: 0.9, proyeccion: null });
    expect(avance.porcentajeDeLaMetaDePeso).toBeNull();
  });

  it('sin pesajes no hay avance', () => {
    expect(avanceDelLote([], { pesoMetaKg: '450', gdpMetaKg: '1' })).toMatchObject({
      pesoKg: null,
      porcentajeDeLaMetaDePeso: null,
      proyeccion: null,
    });
  });
});
