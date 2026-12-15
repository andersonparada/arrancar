import { describe, expect, it } from 'vitest';
import type { CriaEnElHato } from '../../dto/pendientes-de-reproduccion.dto.js';
import { armarPendientesDeReproduccion } from './armar-pendientes-de-reproduccion.js';

const HOY = '2026-12-01';
let numero = 0;

const cria = (nacio: string, cambios: Partial<CriaEnElHato> = {}): CriaEnElHato => ({
  id: `c${++numero}`,
  arete: null,
  nombre: null,
  madreArete: null,
  especie: 'bovino',
  sexo: 'hembra',
  categoria: 'ternera',
  fechaDeNacimiento: nacio,
  ...cambios,
});

const porDestetar = (crias: CriaEnElHato[]) =>
  armarPendientesDeReproduccion(
    { hembras: [], crias, hoy: HOY },
    { diasParaDiagnostico: {}, diasAntesDelPartoParaSecar: {}, diasDeDestete: { bovino: 240 } },
  ).porDestetar;

describe('crías por destetar', () => {
  it('la cría a la que ya pasaron los días de su especie, de la más antigua a la más reciente', () => {
    const vieja = cria('2026-01-01');
    const reciente = cria('2026-03-30');
    const chica = cria('2026-08-01');
    const lista = porDestetar([reciente, chica, vieja]);
    expect(lista.map((p) => p.animalId)).toEqual([vieja.id, reciente.id]);
    expect(lista[0]).toMatchObject({ fechaIndicada: '2026-08-29', diasDeAtraso: 94 });
  });

  it('no incluye a quien ya no es cría ni a la especie que no se desteta en el sistema', () => {
    const destetada = cria('2026-01-01', { categoria: 'destete_hembra' });
    const ave = cria('2026-01-01', { especie: 'ave' });
    expect(porDestetar([destetada, ave])).toEqual([]);
  });

  it('sin días configurados usa los del catálogo de la especie', () => {
    const bufala = cria('2026-01-01', { especie: 'bubalino' });
    expect(porDestetar([bufala]).map((p) => p.animalId)).toEqual([bufala.id]);
  });
});
