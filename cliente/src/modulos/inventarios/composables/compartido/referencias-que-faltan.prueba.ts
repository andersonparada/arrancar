import { describe, expect, it } from 'vitest';
import { avisoDeConceptosDeGasto, avisoDeReferencias } from './referencias-que-faltan';

const puedeCon =
  (...permisos: string[]) =>
  (permiso: string) =>
    permisos.includes(permiso);

describe('avisoDeReferencias', () => {
  it('sin faltantes no avisa nada', () => {
    const puede = puedeCon('inventarios.articulos.ver', 'inventarios.bodegas.ver');
    expect(avisoDeReferencias(puede, ['articulos', 'bodegas'])).toBeNull();
  });

  it('dice qué permiso falta y cómo corregirlo', () => {
    const aviso = avisoDeReferencias(puedeCon('inventarios.articulos.ver'), ['articulos', 'bodegas']);
    expect(aviso).toMatch(/ver las bodegas/);
    expect(aviso).not.toMatch(/ver los artículos/);
    expect(aviso).toMatch(/administra los accesos/);
  });

  it('nombra todos los que faltan', () => {
    expect(avisoDeReferencias(puedeCon(), ['articulos', 'bodegas'])).toMatch(/ver los artículos y ver las bodegas/);
  });
});

describe('avisoDeConceptosDeGasto', () => {
  it('avisa cuando no hay ningún concepto para elegir', () => {
    const aviso = avisoDeConceptosDeGasto({ cargando: false, fallo: false, cantidad: 0 });
    expect(aviso).toContain('Cree en el Libro de compras');
  });

  it('no avisa mientras carga, si falló o si hay conceptos', () => {
    expect(avisoDeConceptosDeGasto({ cargando: true, fallo: false, cantidad: 0 })).toBeNull();
    expect(avisoDeConceptosDeGasto({ cargando: false, fallo: true, cantidad: 0 })).toBeNull();
    expect(avisoDeConceptosDeGasto({ cargando: false, fallo: false, cantidad: 2 })).toBeNull();
  });
});
