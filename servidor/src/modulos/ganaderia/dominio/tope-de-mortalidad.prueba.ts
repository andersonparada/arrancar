import { describe, expect, it } from 'vitest';
import {
  baseDelTope,
  exigirDentroDelTope,
  topeDelDia,
  TOPES_POR_OMISION,
  type MovimientoParaElTope,
} from './tope-de-mortalidad.js';

const m = (tipo: MovimientoParaElTope['tipo'], cabezas: number, fecha = '2026-02-01'): MovimientoParaElTope => ({
  tipo,
  cabezas,
  fecha,
  categoria: 'pollo_de_engorde',
});

const anotar = (libro: MovimientoParaElTope[], cabezas: number, especie: 'ave' | 'ovino' = 'ave') =>
  exigirDentroDelTope(libro, { fecha: '2026-02-01', cabezas, tope: TOPES_POR_OMISION[especie]! });

describe('tope de muertes y descartes sin causa', () => {
  it('el primer día cuenta lo que entró: 25 pasan y 26 piden causa', () => {
    const libro = [m('compra', 5088)];

    expect(baseDelTope(libro, '2026-02-01')).toBe(5088);
    expect(() => anotar(libro, 25)).not.toThrow();
    expect(() => anotar(libro, 26)).toThrow('hasta 25');
  });

  it('suma lo ya anotado ese día, muertes y descartes; las bajas con causa no', () => {
    const libro = [m('compra', 5088), m('muerte', 15), m('descarte', 5), { ...m('baja', 500), tipo: 'baja' as const }];

    expect(() => anotar(libro, 5)).not.toThrow();
    expect(() => anotar(libro, 10)).toThrow('ya van 20');
  });

  it('con pocas cabezas manda el mínimo: en 20 gallinas, 3 pasan y 4 piden causa', () => {
    const libro = [m('alta_inicial', 20, '2026-01-01')];

    expect(() => anotar(libro, 3)).not.toThrow();
    expect(() => anotar(libro, 4)).toThrow('hasta 3');
  });

  it('en ovejas toda muerte pide causa', () => {
    expect(topeDelDia(1000, TOPES_POR_OMISION.ovino!)).toBe(0);
    expect(() => anotar([m('compra', 100)], 1, 'ovino')).toThrow('toda muerte o descarte lleva su causa');
  });

  it('cambiar de categoría dentro del lote el mismo día no infla la base', () => {
    const libro = [m('alta_inicial', 1000, '2026-01-01'), m('paso_salida', 500), m('paso_entrada', 500)];

    expect(baseDelTope(libro, '2026-02-01')).toBe(1000);
  });

  it('trasladar el lote completo a otra finca no dobla el tope', () => {
    const libro = [m('alta_inicial', 5000, '2026-01-01'), m('traslado_salida', 5000), m('traslado_entrada', 5000)];

    expect(baseDelTope(libro, '2026-02-01')).toBe(5000);
    expect(() => anotar(libro, 26)).toThrow('hasta 25');
  });

  it('ir y volver entre dos lotes el mismo día no sube el tope, por muchas vueltas que dé', () => {
    const vuelta = [m('paso_salida', 5000), m('paso_entrada', 5000)];
    const libro = [m('alta_inicial', 5000, '2026-01-01'), ...vuelta, ...vuelta];

    expect(baseDelTope(libro, '2026-02-01')).toBe(5000);
  });

  it('de los pasos y traslados cuenta lo que entró neto, sin restar de lo demás', () => {
    const recibe = [m('compra', 100), m('paso_entrada', 300), m('traslado_entrada', 200), m('paso_salida', 50)];
    const entrega = [m('alta_inicial', 1000, '2026-01-01'), m('compra', 100), m('paso_salida', 400)];

    expect(baseDelTope(recibe, '2026-02-01')).toBe(550);
    expect(baseDelTope(entrega, '2026-02-01')).toBe(1100);
  });
});
