import { describe, expect, it } from 'vitest';
import type { HembraConEventos } from '../../dto/pendientes-de-reproduccion.dto.js';
import { armarPendientesDeReproduccion } from './armar-pendientes-de-reproduccion.js';

const HOY = '2026-12-01';
let numero = 0;

const hembra = (cambios: Partial<HembraConEventos> = {}): HembraConEventos => ({
  id: `h${++numero}`,
  arete: `A${numero}`,
  especie: 'bovino',
  servicios: [],
  diagnosticos: [],
  partos: [],
  lactancias: [],
  destetes: [],
  ...cambios,
});

const armar = (hembras: HembraConEventos[], parametros = {}) =>
  armarPendientesDeReproduccion(
    { hembras, crias: [], hoy: HOY },
    { diasParaDiagnostico: {}, diasAntesDelPartoParaSecar: {}, diasDeDestete: {}, ...parametros },
  );

describe('por palpar', () => {
  it('la servida a la que ya pasaron los días del diagnóstico', () => {
    const toca = hembra({ servicios: ['2026-10-01'] });
    const aunNo = hembra({ servicios: ['2026-11-25'] });
    const { porPalpar } = armar([toca, aunNo]);
    expect(porPalpar).toEqual([
      expect.objectContaining({ animalId: toca.id, fechaIndicada: '2026-11-15', diasDeAtraso: 16 }),
    ]);
  });

  it('usa los días configurados de la especie', () => {
    const servida = hembra({ servicios: ['2026-11-25'] });
    expect(armar([servida], { diasParaDiagnostico: { bovino: 5 } }).porPalpar).toHaveLength(1);
  });

  it('la ya diagnosticada no aparece', () => {
    const palpada = hembra({
      servicios: ['2026-10-01'],
      diagnosticos: [{ fecha: '2026-11-15', resultado: 'prenada', fechaProbableDeParto: '2027-07-20' }],
    });
    expect(armar([palpada]).porPalpar).toEqual([]);
  });
});

describe('por secar y próximos partos', () => {
  const enLactancia = { desde: '2026-01-01', hasta: null, motivoDeCierre: null };
  const prenada = (fechaProbable: string, cambios: Partial<HembraConEventos> = {}) =>
    hembra({
      diagnosticos: [{ fecha: '2026-09-01', resultado: 'prenada', fechaProbableDeParto: fechaProbable }],
      lactancias: [enLactancia],
      ...cambios,
    });

  it('la preñada en lactancia a menos de 60 días del parto toca secarla', () => {
    const toca = prenada('2027-01-15');
    const lejos = prenada('2027-06-15');
    const { porSecar, proximosPartos } = armar([lejos, toca]);
    expect(porSecar).toEqual([expect.objectContaining({ animalId: toca.id, fechaIndicada: '2026-11-16' })]);
    expect(proximosPartos.map((p) => p.animalId)).toEqual([toca.id, lejos.id]);
  });

  it('la preñada sin lactancia no se seca, pero sí tiene próximo parto; la seca solo tiene próximo parto', () => {
    const sinLeche = prenada('2027-01-15', { lactancias: [] });
    const seca = prenada('2027-02-15', {
      lactancias: [{ desde: '2026-01-01', hasta: '2026-11-20', motivoDeCierre: 'secado' }],
    });
    const resultado = armar([sinLeche, seca]);
    expect(resultado.porSecar).toEqual([]);
    expect(resultado.proximosPartos).toHaveLength(2);
  });

  it('una preñez ya cumplida con un parto no cuenta', () => {
    const parida = prenada('2026-11-01', { partos: [{ id: 'p', fecha: '2026-11-02', tipo: 'normal' }] });
    expect(armar([parida])).toMatchObject({ porSecar: [], proximosPartos: [] });
  });
});
