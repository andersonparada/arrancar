import { describe, expect, it } from 'vitest';
import {
  armarIndicadoresDelHato,
  type EntradaDeIndicadores,
  type HembraParaIndicadores,
} from './indicadores-del-hato.js';

const TOPES = { diasMaximosDeIntervalo: 1095, diasMaximosAbiertos: 730, diasDeAlerta: 150 };

const hembra = (id: string, cambios: Partial<HembraParaIndicadores> = {}): HembraParaIndicadores => ({
  ...{ id, especie: 'bovino', categoria: 'vaca', proposito: 'cria', propiedad: 'propio' },
  ...{ fechaDeNacimiento: '2020-01-01', tramos: [{ localidadId: 'f1', dias: 731 }] },
  ...{ localidadAlCierre: 'f1', servicios: [], diagnosticos: [], partos: [], lactancias: [] },
  ...cambios,
});

const entrada = (
  hembras: HembraParaIndicadores[],
  cambios: Partial<EntradaDeIndicadores> = {},
): EntradaDeIndicadores => ({
  ...{ desde: '2024-01-01', hasta: '2025-12-31', hembras, filtraPorFinca: false },
  ...{ mesesParaVientre: new Map([['bovino', 21]]), incluirEnSociedad: true, fincas: new Set(['f1']) },
  ...{ topes: TOPES, gestacionPorEspecie: new Map([['bovino', 283]]) },
  ...cambios,
});

const suceso = (fecha: string, tipo: 'normal' | 'aborto') => ({ fecha, tipo, criasVivas: 1, localidadId: 'f1' });

describe('indicadores del hato: los abortos no son partos', () => {
  it('el aborto entre dos partos no parte el intervalo y se cuenta aparte', () => {
    const vaca = hembra('v', {
      partos: [suceso('2024-01-01', 'normal'), suceso('2024-08-01', 'aborto'), suceso('2025-01-01', 'normal')],
    });

    const [especie] = armarIndicadoresDelHato(entrada([vaca])).porEspecie;

    expect(especie).toMatchObject({ intervaloEntrePartosDias: 366, abortos: 1, partosConCriaViva: 2 });
  });

  it('la novilla que aborta y después pare tiene la edad al primer parto del parto', () => {
    const novilla = hembra('n', {
      categoria: 'novilla',
      fechaDeNacimiento: '2022-01-01',
      partos: [suceso('2024-03-01', 'aborto'), suceso('2025-01-01', 'normal')],
    });

    const [especie] = armarIndicadoresDelHato(entrada([novilla])).porEspecie;

    expect(especie).toMatchObject({ edadAlPrimerPartoMeses: 36, abortos: 1, partosConCriaViva: 1 });
  });

  it('con solo un aborto no hay edad al primer parto ni días abiertos', () => {
    const vaca = hembra('v', { partos: [suceso('2024-08-01', 'aborto')] });

    const [especie] = armarIndicadoresDelHato(entrada([vaca])).porEspecie;

    expect(especie).toMatchObject({ edadAlPrimerPartoMeses: null, diasAbiertos: null, abortos: 1 });
  });
});

describe('indicadores del hato: hembras trasladadas entre fincas', () => {
  const trasladada = hembra('t', {
    tramos: [
      { localidadId: 'fa', dias: 31 },
      { localidadId: 'fb', dias: 334 },
    ],
  });
  const cuantas = (fincas: string[], filtraPorFinca = true) =>
    armarIndicadoresDelHato(
      entrada([trasladada], { fincas: new Set(fincas), desde: '2026-01-01', hasta: '2026-12-31', filtraPorFinca }),
    ).hembrasTrasladadas;

  it('con filtro cuenta una vez a la hembra que tuvo días dentro y fuera de las fincas elegidas', () => {
    expect(cuantas(['fa'])).toBe(1);
    expect(cuantas(['fb'])).toBe(1);
  });

  it('con las dos fincas juntas, o sin filtro, no hay trasladadas', () => {
    expect(cuantas(['fa', 'fb'])).toBe(0);
    expect(cuantas(['fa'], false)).toBe(0);
  });

  it('una hembra que nunca estuvo en la finca elegida o que no es vientre no cuenta', () => {
    const ternera = hembra('c', { categoria: 'ternera', tramos: trasladada.tramos });

    expect(cuantas(['fc'])).toBe(0);
    expect(
      armarIndicadoresDelHato(entrada([ternera], { fincas: new Set(['fa']), filtraPorFinca: true })).hembrasTrasladadas,
    ).toBe(0);
  });

  it('la finca ajena cuenta como otra finca y cada hembra cuenta una sola vez', () => {
    const conAjena = hembra('a', {
      tramos: [
        { localidadId: 'fa', dias: 10 },
        { localidadId: 'ajena', dias: 20 },
        { localidadId: 'fb', dias: 30 },
      ],
    });

    const resultado = armarIndicadoresDelHato(entrada([conAjena], { fincas: new Set(['fa']), filtraPorFinca: true }));

    expect(resultado.hembrasTrasladadas).toBe(1);
  });
});
