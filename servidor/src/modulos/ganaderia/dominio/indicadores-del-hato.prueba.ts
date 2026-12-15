import { describe, expect, it } from 'vitest';
import { armarIndicadoresDelHato, type HembraParaIndicadores } from './indicadores-del-hato.js';

const hembra = (id: string, cambios: Partial<HembraParaIndicadores> = {}): HembraParaIndicadores => ({
  ...{ id, especie: 'bovino', categoria: 'vaca', fechaDeNacimiento: '2022-01-01', localidadIds: ['f1'] },
  ...{ servicios: [], diagnosticos: [], partos: [], lactancias: [] },
  ...cambios,
});

describe('armarIndicadoresDelHato', () => {
  it('cuenta las vacas y las hembras con eventos, no las demás, y calcula la natalidad y los abortos', () => {
    const resultado = armarIndicadoresDelHato({
      desde: '2026-01-01',
      hasta: '2026-12-31',
      hembras: [
        hembra('a', { partos: [{ fecha: '2026-03-01', tipo: 'normal', criasVivas: 1 }] }),
        hembra('b', { partos: [{ fecha: '2026-04-01', tipo: 'aborto', criasVivas: 0 }] }),
        hembra('c'),
        hembra('d', { categoria: 'novilla' }),
      ],
    });

    expect(resultado.porEspecie).toHaveLength(1);
    expect(resultado.porEspecie[0]).toMatchObject({ especie: 'bovino', hembras: 3, partosConCriaViva: 1, abortos: 1 });
    expect(resultado.porEspecie[0]?.natalidadPorcentaje).toBeCloseTo(33.3, 0);
  });

  it('sin hembras reproductivas no hay especies', () => {
    expect(
      armarIndicadoresDelHato({
        desde: '2026-01-01',
        hasta: '2026-12-31',
        hembras: [hembra('d', { categoria: 'novilla' })],
      }).porEspecie,
    ).toEqual([]);
  });
});
