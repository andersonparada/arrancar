import { describe, expect, it } from 'vitest';
import { revisarCategoriaContraLaEdad, type AnimalParaRevisarCategoria } from './categoria-contra-la-edad.js';
import { proponerCategoria, type DatosParaProponerCategoria } from './categoria-propuesta.js';
import { categoriaAlDestetar, esCriaPorDestetar } from './destete.js';
import { DesteteNoCorresponde } from './errores-de-reproduccion.js';
import { esCriaAlPie } from './ganado-ajeno.js';
import { pesoTipicoKg } from './pesos-tipicos.js';
import { PARES_DE_ESPECIE_Y_CATEGORIA } from './categorias.js';

const HOY = '2027-06-01';
const UMBRALES = { diasDeDestete: 75, mesesHembraDeReemplazo: null, mesesMachoReproductor: 12, mesesDeAdulto: 36 };

const animal = (cambios: Partial<DatosParaProponerCategoria>): DatosParaProponerCategoria => ({
  especie: 'ovino',
  sexo: 'hembra',
  castrado: false,
  proposito: 'cria',
  fechaDeNacimiento: '2027-05-01',
  categoriaActual: '',
  partos: 0,
  hoy: HOY,
  ...cambios,
});

describe('la categoría propuesta en ovejas, cabras, caballos, burros y mulas', () => {
  it.each([
    [{ fechaDeNacimiento: '2027-05-01' }, 'cordera'],
    [{ fechaDeNacimiento: '2027-01-01' }, 'borrega'],
    [{ fechaDeNacimiento: '2027-01-01', partos: 1 }, 'oveja'],
    [{ sexo: 'macho', fechaDeNacimiento: '2027-01-01' }, 'borrego'],
    [{ sexo: 'macho', fechaDeNacimiento: '2027-01-01', castrado: true }, 'capon'],
    [{ sexo: 'macho', fechaDeNacimiento: '2026-01-01', proposito: 'reproductor' }, 'carnero'],
    [{ especie: 'caprino', fechaDeNacimiento: '2027-01-01' }, 'cabra_de_reemplazo'],
    [{ especie: 'caprino', sexo: 'macho', fechaDeNacimiento: '2025-01-01', proposito: 'reproductor' }, 'macho_cabrio'],
    [{ especie: 'equino', fechaDeNacimiento: '2025-01-01' }, 'potranca'],
    [{ especie: 'equino', fechaDeNacimiento: '2025-01-01', partos: 1 }, 'yegua'],
    [{ especie: 'equino', sexo: 'macho', fechaDeNacimiento: '2023-01-01' }, 'caballo'],
    [{ especie: 'equino', sexo: 'macho', fechaDeNacimiento: '2023-01-01', proposito: 'reproductor' }, 'semental'],
    [{ especie: 'asnal', sexo: 'macho', fechaDeNacimiento: '2023-01-01' }, 'burro'],
    [{ especie: 'mular', sexo: 'macho', fechaDeNacimiento: '2027-01-01' }, 'muleto'],
    [{ especie: 'mular', fechaDeNacimiento: '2023-01-01' }, 'mula'],
  ] as const)('%o es %s', (cambios, categoria) => {
    expect(proponerCategoria(animal(cambios), UMBRALES)).toBe(categoria);
  });

  it.each([
    [{ especie: 'porcino', sexo: 'hembra' }, 'primeriza'],
    [{ especie: 'porcino', sexo: 'hembra', partos: 1 }, 'cerda'],
    [{ especie: 'porcino', sexo: 'macho' }, 'verraco'],
    [{ especie: 'porcino', sexo: 'macho', castrado: true }, null],
  ] as const)('un cerdo con arete %o es %s', (cambios, categoria) => {
    expect(proponerCategoria(animal(cambios), UMBRALES)).toBe(categoria);
  });

  it('cada categoría que pastorea tiene peso típico: ninguna pastorea gratis', () => {
    const sinPeso = PARES_DE_ESPECIE_Y_CATEGORIA.filter(
      ([especie, categoria]) => especie !== 'porcino' && pesoTipicoKg(especie, categoria) === null,
    );

    expect(sinPeso).toEqual([]);
  });
});

describe('el destete y las crías al pie', () => {
  it('cambia la categoría en ovejas y cabras', () => {
    expect(categoriaAlDestetar({ especie: 'ovino', sexo: 'hembra', categoria: 'cordera' })).toBe('borrega');
    expect(categoriaAlDestetar({ especie: 'caprino', sexo: 'macho', categoria: 'cabrito' })).toBe('macho_joven');
    expect(esCriaPorDestetar({ especie: 'ovino', sexo: 'macho', categoria: 'cordero' })).toBe(true);
    expect(esCriaAlPie('caprino', 'cabrita')).toBe(true);
  });

  it('en los potros no hay destete que cambie la categoría', () => {
    const potro = { especie: 'equino', sexo: 'macho', categoria: 'potro' } as const;

    expect(esCriaPorDestetar(potro)).toBe(false);
    expect(() => categoriaAlDestetar(potro)).toThrow(DesteteNoCorresponde);
  });
});

describe('la categoría contra la edad en otras especies', () => {
  const revisado = (cambios: Partial<AnimalParaRevisarCategoria>) =>
    revisarCategoriaContraLaEdad(
      {
        ...animal({}),
        fechaDeNacimiento: '2024-01-01',
        categoria: 'oveja',
        arete: 'O-1',
        localidadId: 'finca',
        nacimientoEstimado: false,
        ...cambios,
      },
      HOY,
      { umbrales: UMBRALES, toleranciaEnMeses: 3 },
    );

  it('no avisa de una oveja adulta sin partos anotados ni de una borrega grande', () => {
    expect(revisado({})).toBeNull();
    expect(revisado({ categoria: 'borrega' })).toBeNull();
  });

  it('avisa de lo claro', () => {
    expect(revisado({ fechaDeNacimiento: '2027-05-01' })).toBe('cria_registrada_como_adulta');
    expect(revisado({ categoria: 'cordera' })).toBe('adulto_registrado_como_cria');
    expect(revisado({ sexo: 'macho', categoria: 'capon' })).toBe('novillo_sin_marcar_castrado');
  });
});
