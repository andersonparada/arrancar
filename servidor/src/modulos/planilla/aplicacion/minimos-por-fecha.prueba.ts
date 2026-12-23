import { describe, expect, it } from 'vitest';
import { CONDICION_DE_JORNAL, tramoDe } from '../dominio/calculo/entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo } from '../dominio/calculo/entrada.js';
import { MinimosPorFecha } from './minimos-por-fecha.js';
import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';

const DIARIOS = { agricola: '120.00', no_agricola: '130.00', exportadora_maquila: '110.00' };
const ANIO = { desde: '2026-01-01', hasta: '2026-12-31' };
const minimos = () =>
  new MinimosPorFecha({
    circunscripcionDe: async () => ({ circunscripcion: 1 }) as never,
    salarioMinimo: async (actividad) => ({ diario: DIARIOS[actividad], mensual: '3000.00' }) as never,
  });

const novedad = (fecha: string, actividadesDeLabor?: NovedadDeCalculo['actividadesDeLabor']) =>
  ({ id: fecha, fecha, actividadesDeLabor }) as NovedadDeCalculo;

/** El mínimo de cada novedad de una persona de condición agrícola. */
async function delDia(novedades: NovedadDeCalculo[], previas: NovedadDeCalculo[] = []) {
  const persona = {
    tramos: [tramoDe(ANIO, { ...CONDICION_DE_JORNAL, actividad: 'agricola' }, [])],
    departamentoCodigo: '01',
    novedades,
    novedadesPrevias: previas,
    novedadesYaTomadas: [],
  } as unknown as PersonaParaCalcular;
  const completas = await minimos().paraLasNovedades(persona);
  return completas.novedades.map(({ minimoDiario }) => minimoDiario);
}

describe('el mínimo de cada fecha según la labor (PL-DIA §4.4)', () => {
  it('usa el de la actividad de la labor, y el de la condición si la labor no la dice', async () => {
    const novedades = [
      novedad('2026-03-02', ['no_agricola']),
      novedad('2026-03-03', ['exportadora_maquila']),
      novedad('2026-03-04', [null]),
      novedad('2026-03-05'),
    ];

    expect(await delDia(novedades)).toEqual([13_000, 11_000, 12_000, 12_000]);
  });

  it('con varias labores en la fecha toma el mayor, también para las horas sin labor y lo de otra planilla', async () => {
    const labores = novedad('2026-03-02', ['agricola', 'no_agricola']);
    const horasAparte = novedad('2026-03-03', ['exportadora_maquila']);

    expect(await delDia([labores, horasAparte], [novedad('2026-03-03', ['no_agricola'])])).toEqual([13_000, 13_000]);
  });
});
