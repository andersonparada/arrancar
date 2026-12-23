import { describe, expect, it } from 'vitest';
import { RUBROS_INICIALES, TIPOS_DE_LABOR_INICIALES } from './catalogos-iniciales.js';
import { LISTAS_DE_LABORES } from './labores-sugeridas.js';
import { revisarLabores, type CatalogoDeLabores } from './revision-de-labores-sugeridas.js';

const catalogo = (cambios: Partial<CatalogoDeLabores> = {}): CatalogoDeLabores => ({
  tipos: TIPOS_DE_LABOR_INICIALES.map(({ nombre }) => ({ id: nombre, nombre, activo: true, unidadSugerida: null })),
  rubros: RUBROS_INICIALES.map((nombre) => ({ id: nombre, nombre, activo: true })),
  conGanado: false,
  ...cambios,
});

const de = (clave: string, cambios: Partial<CatalogoDeLabores> = {}) =>
  revisarLabores(LISTAS_DE_LABORES.find((lista) => lista.clave === clave)!.labores, catalogo(cambios));

describe('labores sugeridas por cultivo', () => {
  it('cada labor va a un rubro inicial y lo que solo se completa está en el catálogo inicial', () => {
    const iniciales = new Set(TIPOS_DE_LABOR_INICIALES.map(({ nombre }) => nombre));
    for (const labor of LISTAS_DE_LABORES.flatMap((lista) => lista.labores)) {
      expect(RUBROS_INICIALES).toContain(labor.rubro);
      expect(iniciales.has(labor.nombre)).toBe(Boolean(labor.soloSiExiste));
    }
  });

  it('lo nuevo viene marcado salvo lo que depende de cómo trabaja la finca', () => {
    const sinMarcar = de('tabaco').filter((labor) => labor.estado === 'nueva' && !labor.marcada);

    expect(sinMarcar.map((labor) => labor.nombre)).toEqual(['Corte de mata']);
  });

  it('a una labor que ya existe se le ofrece la unidad, sin marcar', () => {
    const corte = de('papaya').find((labor) => labor.nombre === 'Corte');

    expect(corte).toMatchObject({ estado: 'ofrecer_unidad', marcada: false, unidadSugerida: 'caja' });
  });

  it('si ya tiene unidad, está inactiva o la empresa la borró, no se ofrece nada', () => {
    const tipos = [{ id: '1', nombre: 'corté', activo: true, unidadSugerida: 'canasta' }];

    expect(de('papaya', { tipos }).find((labor) => labor.nombre === 'Corte')?.estado).toBe('ya_existe');
    expect(de('papaya', { tipos: [] }).map((labor) => labor.nombre)).not.toContain('Corte');
    const inactiva = [{ id: '1', nombre: 'Corte', activo: false, unidadSugerida: null }];
    expect(de('papaya', { tipos: inactiva }).find((labor) => labor.nombre === 'Corte')?.estado).toBe('ya_existe');
  });

  it('sin Ganadería no se ofrece el corte para silo', () => {
    const nombres = (conGanado: boolean) => de('milpa', { conGanado }).map((labor) => labor.nombre);

    expect(nombres(false)).not.toContain('Corte para silo');
    expect(nombres(true)).toContain('Corte para silo');
  });

  it('sin el rubro activo la labor no viene marcada', () => {
    const rubros = [{ id: 'Siembra', nombre: 'Siembra', activo: false }];

    expect(de('tabaco', { rubros }).every((labor) => labor.rubroId === null && !labor.marcada)).toBe(true);
  });
});
