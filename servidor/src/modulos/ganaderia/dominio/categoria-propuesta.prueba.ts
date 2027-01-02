import { describe, expect, it } from 'vitest';
import { categoriaDeAlta, proponerCategoria, type DatosParaProponerCategoria } from './categoria-propuesta.js';
import { diasEntre, mesesCumplidos } from './edad.js';

const UMBRALES = { diasDeDestete: 240, mesesHembraDeReemplazo: 18, mesesMachoReproductor: 24, mesesDeAdulto: null };

const animal = (cambios: Partial<DatosParaProponerCategoria>): DatosParaProponerCategoria => ({
  especie: 'bovino',
  sexo: 'hembra',
  castrado: false,
  proposito: 'cria',
  fechaDeNacimiento: '2025-01-01',
  categoriaActual: 'ternera',
  partos: 0,
  hoy: '2026-09-29',
  ...cambios,
});

describe('la edad', () => {
  it('cuenta días y meses cumplidos', () => {
    expect(diasEntre('2026-01-01', '2026-01-31')).toBe(30);
    expect(mesesCumplidos('2026-01-31', '2026-02-28')).toBe(1);
    expect(mesesCumplidos('2026-01-15', '2026-02-14')).toBe(0);
  });
});

describe('la categoría propuesta', () => {
  it('una hembra de 20 meses sin partos pasa a novilla', () => {
    expect(proponerCategoria(animal({ fechaDeNacimiento: '2025-01-15' }), UMBRALES)).toBe('novilla');
  });

  it('una hembra con partos pasa a vaca', () => {
    expect(proponerCategoria(animal({ partos: 1 }), UMBRALES)).toBe('vaca');
  });

  it('un macho castrado después del destete es novillo', () => {
    const datos = animal({ sexo: 'macho', castrado: true, categoriaActual: 'ternero' });
    expect(proponerCategoria(datos, UMBRALES)).toBe('novillo');
  });

  it('un reproductor entero de más de 24 meses es toro', () => {
    const datos = animal({
      sexo: 'macho',
      proposito: 'reproductor',
      categoriaActual: 'torete',
      fechaDeNacimiento: '2024-01-01',
    });
    expect(proponerCategoria(datos, UMBRALES)).toBe('toro');
  });

  it('nunca baja la categoría ni propone sin fecha de nacimiento', () => {
    expect(proponerCategoria(animal({ categoriaActual: 'vaca' }), UMBRALES)).toBeNull();
    expect(proponerCategoria(animal({ fechaDeNacimiento: null }), UMBRALES)).toBeNull();
  });

  it('sin fecha de nacimiento, el parto basta para proponer la categoría adulta', () => {
    const sinFecha = { fechaDeNacimiento: null, partos: 1 };
    expect(proponerCategoria(animal({ ...sinFecha, categoriaActual: 'novilla' }), UMBRALES)).toBe('vaca');
    const cerda = animal({ ...sinFecha, especie: 'porcino', categoriaActual: 'primeriza' });
    expect(proponerCategoria(cerda, UMBRALES)).toBe('cerda');
    expect(proponerCategoria(animal({ ...sinFecha, categoriaActual: 'vaca' }), UMBRALES)).toBeNull();
    expect(proponerCategoria(animal({ ...sinFecha, sexo: 'macho' }), UMBRALES)).toBeNull();
  });

  it('no propone para especies sin reglas', () => {
    expect(proponerCategoria(animal({ especie: 'ave' }), UMBRALES)).toBeNull();
  });

  it('la de alta sale de la edad', () => {
    const base = {
      especie: 'bovino' as const,
      sexo: 'hembra' as const,
      castrado: false,
      proposito: 'cria' as const,
      fechaDeNacimiento: '2026-08-01',
      hoy: '2026-09-29',
    };
    expect(categoriaDeAlta(base, UMBRALES)).toBe('ternera');
  });
});
