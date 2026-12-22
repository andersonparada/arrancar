import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Animal } from '../../servicios/animales.api';
import { criasQueSeOfrecen } from './usar-animal-de-la-serie';
import {
  filasDeCrias,
  filasPorDestetar,
  criasSinArete,
  diasEntreFechas,
  filasDeProximosPartos,
  filasEnRetiro,
  filasPorPalpar,
  rotuloDeCria,
  textoDeEdad,
} from './filas-de-pendientes';
import { textoDeDias } from './textos-de-reproduccion';
import { esCria } from './crias';

beforeEach(() => setActivePinia(createPinia()));

const cria = (cambios: Partial<Animal>): Animal => ({ id: 'a', arete: null, nombre: null, ...cambios }) as Animal;

describe('edad de las crías', () => {
  it('cuenta los días entre dos fechas', () => {
    expect(diasEntreFechas('2026-11-01', '2026-12-01')).toBe(30);
    expect(diasEntreFechas('2026-12-01', '2026-12-01')).toBe(0);
  });

  it('dice días al principio y meses después', () => {
    expect(textoDeEdad(1)).toBe('1 día');
    expect(textoDeEdad(45)).toBe('45 días');
    expect(textoDeEdad(200)).toBe('6 meses');
  });
});

describe('las crías de Pendientes', () => {
  it('se nombran por arete, nombre o «Sin arete», y con su madre', () => {
    expect(rotuloDeCria(cria({ arete: '045', nombre: 'Lola', madreArete: '012' }))).toBe('045 · Lola · hija de 012');
    expect(rotuloDeCria(cria({ nombre: 'Lola' }))).toBe('Lola');
    expect(rotuloDeCria(cria({ madreArete: '012' }))).toBe('Sin arete · hija de 012');
  });

  it('crías: la más grande primero y las de fecha desconocida al final', () => {
    const filas = filasDeCrias(
      [
        cria({ id: '1', arete: 'B', fechaDeNacimiento: '2026-11-01' }),
        cria({ id: '2', arete: 'C' }),
        cria({ id: '3', arete: 'A', fechaDeNacimiento: '2026-06-01', nacimientoEstimado: true }),
      ],
      '2026-12-01',
    );
    expect(filas.map((fila) => fila.animalId)).toEqual(['3', '1', '2']);
    expect(filas.map((fila) => fila.detalle)).toEqual(['6 meses (estimada)', '30 días', 'Sin fecha de nacimiento']);
  });

  it('sin arete: solo las que no lo tienen', () => {
    const filas = criasSinArete([cria({ id: '1', arete: 'A' }), cria({ id: '2' })], '2026-12-01');
    expect(filas.map((fila) => fila.animalId)).toEqual(['2']);
  });

  it('solo ternero y ternera son crías', () => {
    expect(esCria('ternera')).toBe(true);
    expect(esCria('vaca')).toBe(false);
  });
});

describe('crías por destetar del servidor', () => {
  it('dice el día en que tocaba y el atraso, y nombra a la cría sin arete', () => {
    const base = { especie: 'bovino', fechaIndicada: '2026-11-28', diasDeAtraso: 16 };
    const filas = filasPorDestetar([
      { ...base, animalId: 'c1', arete: '045' },
      { ...base, animalId: 'c2', arete: null },
    ]);
    expect(filas.map((fila) => fila.rotulo)).toEqual(['045', 'Sin arete']);
    expect(filas[0]?.detalle).toBe(`Tocaba destetar el ${formatearFecha('2026-11-28')} (hace 16 días)`);
  });
});

describe('rótulo de las crías por destetar', () => {
  it('nombra a la cría sin arete por su nombre y su madre', () => {
    const base = { especie: 'bovino', fechaIndicada: '2026-11-28', diasDeAtraso: 16 };
    const filas = filasPorDestetar([
      { ...base, animalId: 'c1', arete: null, nombre: 'Manchita', madreArete: '012' },
      { ...base, animalId: 'c2', arete: null, nombre: null, madreArete: '020' },
    ]);
    expect(filas.map((fila) => fila.rotulo)).toEqual(['Manchita · hija de 012', 'Sin arete · hija de 020']);
  });
});

describe('las hembras de Pendientes', () => {
  const hembra = { animalId: 'h', arete: '012', especie: 'bovino', fechaIndicada: '2026-11-28' };

  it('dice cuánto se pasó o cuánto falta', () => {
    expect(textoDeDias(3)).toBe('hace 3 días');
    expect(textoDeDias(-1)).toBe('en 1 día');
    expect(textoDeDias(0)).toBe('hoy');
  });

  it('por palpar nombra a la hembra y cuánto atraso lleva', () => {
    const [fila] = filasPorPalpar([{ ...hembra, diasDeAtraso: 3 }]);
    expect(fila).toMatchObject({ animalId: 'h', rotulo: '012' });
    expect(fila?.detalle).toContain('hace 3 días');
  });

  it('próximos partos avisa cuando ya pasó la fecha', () => {
    const [pasada, futura] = filasDeProximosPartos([
      { ...hembra, diasDeAtraso: 2 },
      { ...hembra, arete: null, diasDeAtraso: -5 },
    ]);
    expect(pasada?.detalle).toContain('ya pasó la fecha');
    expect(futura).toMatchObject({ rotulo: 'Sin arete' });
    expect(futura?.detalle).toContain('en 5 días');
    expect(futura?.detalle).not.toContain('ya pasó');
  });
});

describe('las crías que se ofrecen en la manga', () => {
  const crias = [
    cria({ id: '1', arete: '10', fechaDeNacimiento: '2026-10-01' }),
    cria({ id: '2', fechaDeNacimiento: '2026-09-01', madreArete: '77' }),
    cria({ id: '3', arete: '30', fechaDeNacimiento: '2026-08-01' }),
  ];

  it('quita las que ya tienen su registro y ordena por edad', () => {
    const ofrecidas = criasQueSeOfrecen(crias, { texto: '', yaHecho: (id) => id === '3', soloSinArete: false });
    expect(ofrecidas.map((c) => c.id)).toEqual(['2', '1']);
  });

  it('al aretear solo las sin arete; el texto filtra por arete, nombre o madre', () => {
    const sinArete = criasQueSeOfrecen(crias, { texto: '', yaHecho: () => false, soloSinArete: true });
    expect(sinArete.map((c) => c.id)).toEqual(['2']);
    const porMadre = criasQueSeOfrecen(crias, { texto: '77', yaHecho: () => false, soloSinArete: false });
    expect(porMadre.map((c) => c.id)).toEqual(['2']);
  });
});

describe('animales en retiro en Pendientes', () => {
  const retiro = (animalId: string, arete: string | null, fechas: { carne?: string; leche?: string }) => ({
    animalId,
    arete,
    localidadId: 'f',
    retiroDeCarneHasta: fechas.carne ?? null,
    retiroDeLecheHasta: fechas.leche ?? null,
  });

  it('pone primero al que antes sale y dice qué retiro tiene', () => {
    const filas = filasEnRetiro([
      retiro('1', '101', { carne: '2026-12-30' }),
      retiro('2', null, { carne: '2026-12-28', leche: '2026-12-20' }),
    ]);
    expect(filas.map((fila) => fila.animalId)).toEqual(['2', '1']);
    expect(filas[0]?.rotulo).toBe('Sin arete');
    expect(filas[0]?.detalle).toContain('Carne: no vender hasta el');
    expect(filas[0]?.detalle).toContain('Leche: no entregar hasta el');
    expect(filas[1]?.detalle).not.toContain('Leche');
  });

  it('dice la finca cuando se la dan y la omite cuando no', () => {
    const animales = [retiro('1', '101', { carne: '2026-12-30' })];
    expect(filasEnRetiro(animales, () => 'La Vega')[0]?.detalle).toMatch(/^La Vega · Carne:/);
    expect(filasEnRetiro(animales, () => null)[0]?.detalle).toMatch(/^Carne:/);
  });
});
