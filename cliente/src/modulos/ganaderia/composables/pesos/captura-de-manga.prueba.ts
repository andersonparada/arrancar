import { describe, expect, it } from 'vitest';
import {
  animalEscrito,
  animalesQueCoinciden,
  datosDePesadaDeManga,
  pendientesDeLaManga,
  queFaltaParaPesar,
  resumenDeLaManga,
  textoParaTerminarLaManga,
  rotuloDeAnimalEnManga,
  type AnimalParaPesar,
  type PesadaCapturada,
} from './captura-de-manga';

const animal = (id: string, arete: string | null, nombre: string | null = null): AnimalParaPesar => ({
  id,
  arete,
  nombre,
});
const hato = [animal('a', '0123', 'Pinta'), animal('b', '0124'), animal('c', '1230')];
const pesada = (animalId: string, pesoKg: number): PesadaCapturada => ({
  pesajeId: `p-${animalId}`,
  animalId,
  rotulo: animalId,
  pesoKg,
});

describe('animal escrito en la manga', () => {
  it('prefiere el arete exacto aunque otros lo contengan', () => {
    expect(animalEscrito(hato, '0123')?.id).toBe('a');
    expect(animalEscrito(hato, ' 0123 ')?.id).toBe('a');
  });

  it('con un solo candidato sin coincidencia exacta lo toma; con varios, ninguno', () => {
    expect(animalEscrito([animal('x', '9990')], '999')?.id).toBe('x');
    expect(animalEscrito(hato, '012')).toBeNull();
    expect(animalEscrito(hato, '')).toBeNull();
  });

  it('reconoce el DIIO y no distingue mayúsculas', () => {
    const conDiio = [{ ...animal('d', null, 'Luna'), diio: 'GT-77' }];
    expect(animalEscrito(conDiio, 'gt-77')?.id).toBe('d');
  });

  it('ofrece los que coinciden por arete o nombre, con tope', () => {
    expect(animalesQueCoinciden(hato, '012').map((a) => a.id)).toEqual(['a', 'b']);
    expect(animalesQueCoinciden(hato, 'pin').map((a) => a.id)).toEqual(['a']);
    expect(animalesQueCoinciden(hato, '0', 2)).toHaveLength(2);
    expect(animalesQueCoinciden(hato, '')).toEqual([]);
  });
});

describe('rótulo de un animal', () => {
  it('arete y nombre, o lo que tenga', () => {
    expect(rotuloDeAnimalEnManga(animal('a', '0123', 'Pinta'))).toBe('0123 · Pinta');
    expect(rotuloDeAnimalEnManga(animal('a', '0123'))).toBe('0123');
    expect(rotuloDeAnimalEnManga(animal('a', null, 'Pinta'))).toBe('Pinta');
    expect(rotuloDeAnimalEnManga(animal('a', null))).toBe('Sin arete');
  });
});

describe('pendientes y resumen', () => {
  it('los pendientes son los que aún no se pesaron', () => {
    expect(pendientesDeLaManga(hato, [pesada('a', 400)]).map((a) => a.id)).toEqual(['b', 'c']);
  });

  it('el resumen cuenta y promedia; vacío no inventa promedio', () => {
    expect(resumenDeLaManga([])).toEqual({ cabezas: 0, promedioKg: null });
    expect(resumenDeLaManga([pesada('a', 400), pesada('b', 300)])).toEqual({ cabezas: 2, promedioKg: 350 });
  });
});

describe('datos de una pesada', () => {
  const contexto = { fecha: '2026-12-01', jornadaId: 'j1', unidad: 'lb' as const, clave: 'clave-1' };

  it('convierte las libras escritas a kilos y manda la clave de captura', () => {
    const datos = datosDePesadaDeManga({ animalId: 'a', peso: '440,92', metodo: 'bascula' }, contexto);
    expect(datos).toMatchObject({ animalId: 'a', pesoKg: '200.00', jornadaId: 'j1', claveDeCaptura: 'clave-1' });
  });

  it('un peso que no sirve no genera datos', () => {
    expect(datosDePesadaDeManga({ animalId: 'a', peso: 'abc', metodo: 'cinta' }, contexto)).toBeNull();
    expect(datosDePesadaDeManga({ animalId: 'a', peso: '0', metodo: 'cinta' }, contexto)).toBeNull();
  });

  it('dice qué falta con la unidad de la empresa', () => {
    expect(queFaltaParaPesar(null, '', 'kg')).toMatch(/arete/);
    expect(queFaltaParaPesar(hato[0] ?? null, '', 'lb')).toMatch(/libras/);
    expect(queFaltaParaPesar(hato[0] ?? null, '', 'kg')).toMatch(/kilos/);
    expect(queFaltaParaPesar(hato[0] ?? null, '400', 'kg')).toBe('');
  });
});

describe('texto para terminar la manga', () => {
  const mostrar = (kilos: number) => `${kilos} kg`;

  it('dice cuántos se pesaron y el promedio', () => {
    expect(textoParaTerminarLaManga({ cabezas: 2, promedioKg: 350 }, null, mostrar)).toBe(
      'Se pesaron 2 animales (promedio 350 kg).',
    );
    expect(textoParaTerminarLaManga({ cabezas: 1, promedioKg: 400 }, 0, mostrar)).toBe(
      'Se pesaron 1 animal (promedio 400 kg).',
    );
  });

  it('avisa cuántos faltan del lote y no inventa promedio si no hay pesos', () => {
    expect(textoParaTerminarLaManga({ cabezas: 0, promedioKg: null }, 5, mostrar)).toBe(
      'Se pesaron 0 animales y faltan 5 del lote.',
    );
  });
});
