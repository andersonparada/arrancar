import { describe, expect, it } from 'vitest';
import type { HembraConEventos } from '../../dto/pendientes-de-reproduccion.dto.js';
import type { DesteteDeCamadaDto } from '../../dto/destete-de-camada.dto.js';
import type { PartoDto } from '../../dto/reproduccion.dto.js';
import { armarPendientesDeReproduccion } from './armar-pendientes-de-reproduccion.js';
import { armarReproduccionDeLaHembra } from './armar-reproduccion-de-la-hembra.js';

const PARAMETROS = {
  diasParaDiagnostico: {},
  diasAntesDelPartoParaSecar: {},
  diasDeDestete: {},
  diasDeGestacion: { porcino: 114 },
};

const cerda = (cambios: Partial<HembraConEventos>): HembraConEventos => ({
  id: 'c1',
  arete: 'C-1',
  especie: 'porcino',
  servicios: [],
  diagnosticos: [],
  partos: [],
  lactancias: [],
  destetes: [],
  ...cambios,
});

const armar = (hembra: HembraConEventos, hoy: string) =>
  armarPendientesDeReproduccion({ hembras: [hembra], crias: [], hoy }, PARAMETROS);

const parto = (id: string, fecha: string) => ({ id, fecha, tipo: 'normal' as const, criasVivas: 10 });

describe('el destete de una camada anterior no toca a la recién parida', () => {
  // La camada vieja se cerró tarde: su destete quedó después del parto nuevo.
  const tarde = { partoId: 'p1', fecha: '2026-10-05' };
  const partos = [parto('p1', '2026-05-01'), parto('p2', '2026-10-01')];

  it('no la pone en «Destetada sin servir»', () => {
    const recienParida = cerda({ partos, destetes: [tarde] });

    expect(armar(recienParida, '2026-10-20').destetadasSinServir).toEqual([]);
  });

  it('en su ficha sigue parida', () => {
    const eventos = {
      servicios: [],
      diagnosticos: [],
      lactancias: [],
      partos: partos.map((p) => ({ ...p, estado: 'vigente', loteDeCriasId: 'l' }) as unknown as PartoDto),
      camada: { destetes: [{ ...tarde, estado: 'vigente' } as DesteteDeCamadaDto], pesosAlNacer: new Map() },
    };
    const contexto = { hembraId: 'c1', fechaDeNacimiento: null, hoy: '2026-10-20' };

    expect(armarReproduccionDeLaHembra(contexto, eventos).estado).toBe('parida');
  });
});

describe('«Parto próximo» de las cerdas', () => {
  const diagnostico = { fecha: '2026-06-20', resultado: 'prenada' as const, fechaProbableDeParto: null };

  it('no usa un servicio anterior al último parto', () => {
    const preñada = cerda({
      servicios: ['2026-01-10'],
      partos: [parto('p1', '2026-05-04')],
      diagnosticos: [diagnostico],
    });

    expect(armar(preñada, '2026-07-01').proximosPartos).toEqual([]);
  });

  it('la servida sin diagnóstico sale 20 días después de la fecha probable', () => {
    const servida = cerda({ servicios: ['2026-01-01'] });
    const esperada = (hoy: string) => armar(servida, hoy).proximosPartos.length;

    // 1 ene + 114 = 25 abr; 25 abr + 20 = 15 may.
    expect([esperada('2026-04-25'), esperada('2026-05-15'), esperada('2026-05-16')]).toEqual([1, 1, 0]);
  });
});
