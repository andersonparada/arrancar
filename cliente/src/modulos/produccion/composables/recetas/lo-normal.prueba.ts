import { describe, expect, it } from 'vitest';
import { varioDeVersion } from './detalles-de-receta';
import { conRinde, productoDeRecetaNuevo, recetaNueva } from './edicion-de-receta';
import { desdeCuandoPuede } from './fechas';
import { nombrePorOmision } from './nombre-de-receta';
import { avisosDeReceta } from './opciones-de-receta';
import { conLoNormalVigente } from './pregunta-de-lo-normal';
import type { Version } from '../../servicios/recetas.api';
import { createPinia, setActivePinia } from 'pinia';

const NOMBRES: Record<string, string> = { leche: 'Leche', queso: 'Queso fresco', crema: 'Crema', suero: 'Suero' };
const catalogos = {
  nombreDe: (id: string) => NOMBRES[id] ?? '',
  unidadBaseDe: (id: string | null) => ({ magnitud: id === 'leche' ? 'volumen' : 'masa' }) as never,
  nombreDeUnidad: (id: string | null) => ({ l: 'Litro', gal: 'Galón', lb: 'Libra' })[id!] ?? '',
};

function queseria() {
  const inicial = conRinde(recetaNueva(), 'varios');
  return {
    ...inicial,
    ...{ rendimiento: '100', unidadId: 'l', rendimientoNormal: '3.5' },
    materia: { ...inicial.materia, articulos: [{ ...inicial.materia.articulos[0]!, articuloId: 'leche' }] },
    productos: ['queso', 'crema', 'suero'].map((articuloId) => ({
      ...productoDeRecetaNuevo(),
      ...{ articuloId, unidadId: 'lb' },
    })),
  };
}

describe('el nombre de una receta de varios que se deja vacío', () => {
  it('no es «Despiece de» cuando la materia prima no se pesa: dice lo que sale', () => {
    expect(nombrePorOmision(queseria(), catalogos)).toBe('Queso fresco, crema y suero');
  });

  it('es «Despiece de» cuando todo se pesa', () => {
    const pesado = { ...catalogos, unidadBaseDe: () => ({ magnitud: 'masa' }) as never };

    expect(nombrePorOmision(queseria(), pesado)).toBe('Despiece de Leche');
  });
});

describe('lo normal al cambiar de unidad', () => {
  it('se vacía y se avisa, porque el número ya significaría otra cosa', () => {
    const antes = queseria();

    const ahora = conLoNormalVigente(antes, { ...antes, unidadId: 'gal' }, catalogos);

    expect([ahora.rendimientoNormal, ahora.seBorroLoNormal]).toEqual(['', true]);
  });

  it('se conserva si cambia otra cosa o si se acaba de escribir', () => {
    const antes = queseria();

    expect(conLoNormalVigente(antes, { ...antes, rendimiento: '200' }, catalogos).rendimientoNormal).toBe('3.5');
    const escrito = { ...antes, unidadId: 'gal', rendimientoNormal: '4' };
    expect(conLoNormalVigente(antes, escrito, catalogos)).toBe(escrito);
  });
});

describe('lo normal en la ficha de la receta', () => {
  const version = (sePesaTodo: boolean) =>
    ({
      rendimientoNormal: '3.5000',
      sePesaTodo,
      renglones: [
        { id: 'r', esBase: true, articulos: [{ articuloNombre: 'Leche', unidadNombre: 'Litro', cantidad: '100' }] },
      ],
      productos: [{ articuloId: 'queso', articuloNombre: 'Queso', unidadNombre: 'Libra', clase: 'principal' }],
    }) as unknown as Version;

  it('dice las unidades o el %', () => {
    setActivePinia(createPinia());

    expect(varioDeVersion(version(false)).normal).toMatch(
      /^Normalmente usa 3\.50? litros de leche por cada libra de queso$/,
    );
    expect(varioDeVersion(version(true)).normal).toMatch(/^Normalmente se aprovecha el 3\.50? %$/);
  });
});

describe('poner en uso', () => {
  const publicada = { estado: 'publicada', vigenteDesde: '2026-12-31' };

  it('propone el día siguiente si la versión anterior rige desde hoy', () => {
    expect(desdeCuandoPuede([publicada], '2026-12-31')).toEqual({ fecha: '2027-01-01', anterior: '2026-12-31' });
    expect(desdeCuandoPuede([publicada], '2027-01-05')).toEqual({ fecha: '2027-01-05', anterior: null });
    expect(desdeCuandoPuede([], '2026-12-31').fecha).toBe('2026-12-31');
  });

  it('avisa qué producto no tiene precio, solo a quien ve costos', () => {
    const articulos = [{ id: 'queso', nombre: 'Queso fresco' }] as never;
    const edicion = { ...queseria(), productos: queseria().productos.slice(0, 1) };

    expect(avisosDeReceta(edicion, articulos, true)[0]).toMatch(/^Falta el precio de «Queso fresco»/);
    expect(avisosDeReceta(edicion, articulos, false)).toEqual([]);
  });
});
