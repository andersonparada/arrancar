import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto, FechaAnteriorALaVigente } from './errores-de-animales.js';
import { AnimalDadoDeBaja, AnimalDeOtraFincaQueElLote, EspecieDistintaDelLote } from './errores-de-lotes.js';
import { Lote } from './lote.js';
import {
  AnimalNoEstaEnElLote,
  exigirQuePuedanEntrar,
  exigirQuePuedanSalir,
  type AnimalParaLote,
} from './pertenencia-a-lote.js';

const lote = Lote.crear(Identificador.nuevo<'Empresa'>(), {
  codigo: 'L1',
  nombre: 'Lote',
  localidadId: 'finca',
  especie: 'bovino',
  finalidad: 'engorde',
  fechaDeInicio: '2026-01-01',
  pesoMetaKg: null,
  gdpMetaKg: null,
  fechaObjetivo: null,
  observaciones: null,
});

const animal = (cambios: Partial<AnimalParaLote> = {}): AnimalParaLote => ({
  id: 'a1',
  arete: 'A-1',
  especie: 'bovino',
  estado: 'en_hato',
  localidadId: 'finca',
  loteId: null,
  desdeEnLote: null,
  ...cambios,
});

describe('entrar a un lote', () => {
  it('acepta animales del hato, de la especie y la finca del lote', () => {
    expect(() => exigirQuePuedanEntrar(lote, [animal(), animal({ id: 'a2' })], '2026-02-01')).not.toThrow();
  });

  it.each([
    ['de otra especie', { especie: 'bubalino' as const }, EspecieDistintaDelLote],
    ['dado de baja', { estado: 'dado_de_baja' as const }, AnimalDadoDeBaja],
    ['de otra finca', { localidadId: 'otra' }, AnimalDeOtraFincaQueElLote],
    ['que ya está en el lote', { loteId: lote.id.valor }, CambioSinEfecto],
    ['que entró a su lote actual ese mismo día', { loteId: 'x', desdeEnLote: '2026-02-01' }, FechaAnteriorALaVigente],
  ])('rechaza un animal %s', (_caso, cambios, error) => {
    expect(() => exigirQuePuedanEntrar(lote, [animal(cambios)], '2026-02-01')).toThrow(error);
  });
});

describe('salir de un lote', () => {
  it('exige que el animal esté en ese lote y que la fecha sea posterior a su entrada', () => {
    const adentro = animal({ loteId: 'L', desdeEnLote: '2026-01-10' });

    expect(() => exigirQuePuedanSalir('L', [adentro], '2026-02-01')).not.toThrow();
    expect(() => exigirQuePuedanSalir('otro', [adentro], '2026-02-01')).toThrow(AnimalNoEstaEnElLote);
    expect(() => exigirQuePuedanSalir('L', [adentro], '2026-01-10')).toThrow(FechaAnteriorALaVigente);
  });
});
