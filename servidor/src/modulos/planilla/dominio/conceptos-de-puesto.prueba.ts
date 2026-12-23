import { describe, expect, it } from 'vitest';
import { catalogoDeLeyDePrueba } from '../pruebas/dobles-de-puestos.js';
import {
  exigirConceptosAdmitidos,
  normalizarConceptosDePuesto,
  type InformacionDeConcepto,
} from './conceptos-de-puesto.js';
import { ConceptoNoAdmitidoEnPuesto, PuestoInvalido } from './errores-de-puesto.js';

const catalogo = new Map(catalogoDeLeyDePrueba().map((concepto) => [concepto.id, concepto]));
const sinPrevios = new Set<string>();
const concepto = (clave: string) => ({ conceptoId: `id-${clave}`, valor: null, cantidad: null });

const exigir = (
  clave: string,
  previos: ReadonlySet<string> = sinPrevios,
  cambios: Partial<InformacionDeConcepto> = {},
) => {
  const base = catalogo.get(`id-${clave}`)!;
  const propio = new Map([[base.id, { ...base, ...cambios }]]);
  exigirConceptosAdmitidos([concepto(clave)], propio, previos);
};

describe('normalizar los conceptos del puesto', () => {
  it('lleva el valor a cuatro decimales y la cantidad a dos', () => {
    const [jornal] = normalizarConceptosDePuesto([{ conceptoId: 'a', valor: '110', cantidad: '3' }]);

    expect(jornal).toEqual({ conceptoId: 'a', valor: '110.0000', cantidad: '3.00' });
  });

  it('acepta el destajo de Q35 por quintal sin pasar por float', () => {
    const [destajo] = normalizarConceptosDePuesto([{ conceptoId: 'a', valor: '35.5', cantidad: null }]);

    expect(destajo?.valor).toBe('35.5000');
  });

  it.each([
    ['un valor negativo', { conceptoId: 'a', valor: '-1', cantidad: null }],
    ['un valor con cinco decimales', { conceptoId: 'a', valor: '1.12345', cantidad: null }],
    ['una cantidad en cero', { conceptoId: 'a', valor: null, cantidad: '0' }],
    ['una cantidad con tres decimales', { conceptoId: 'a', valor: null, cantidad: '1.001' }],
  ])('rechaza %s', (_caso, malo) => {
    expect(() => normalizarConceptosDePuesto([malo])).toThrow(PuestoInvalido);
  });

  it('rechaza un concepto repetido y más conceptos que el tope', () => {
    const repetido = [concepto('jornal'), concepto('jornal')];
    const demasiados = Array.from({ length: 41 }, (_, i) => ({ conceptoId: `c${i}`, valor: null, cantidad: null }));

    expect(() => normalizarConceptosDePuesto(repetido)).toThrow(PuestoInvalido);
    expect(() => normalizarConceptosDePuesto(demasiados)).toThrow(PuestoInvalido);
  });
});

describe('conceptos que admite un puesto', () => {
  it.each(['sueldo_ordinario', 'jornal', 'destajo', 'horas_extra', 'comision'])('admite %s', (clave) => {
    expect(() => exigir(clave)).not.toThrow();
  });

  it.each([
    ['isr', 'el ISR'],
    ['anticipo', 'un descuento'],
    ['igss_laboral', 'la cuota laboral'],
    ['especie_alimentos_campo', 'la comida'],
    ['ventaja_economica', 'la vivienda'],
    ['bonificacion_incentivo', 'la bonificación incentivo (la pone el motor)'],
    ['septimo_dia', 'el séptimo día (lo pone el motor)'],
    ['asueto_pagado', 'el asueto pagado (lo pone el motor)'],
  ])('no admite %s: %s', (clave) => {
    expect(() => exigir(clave)).toThrow(ConceptoNoAdmitidoEnPuesto);
  });

  it('no admite un concepto inactivo, salvo que el puesto ya lo tuviera', () => {
    expect(() => exigir('comision', sinPrevios, { activo: false })).toThrow(ConceptoNoAdmitidoEnPuesto);
    expect(() => exigir('comision', new Set(['id-comision']), { activo: false })).not.toThrow();
  });

  it('no admite un concepto que no existe', () => {
    expect(() => exigirConceptosAdmitidos([concepto('jornal')], new Map(), sinPrevios)).toThrow(
      ConceptoNoAdmitidoEnPuesto,
    );
  });
});

describe('horas ordinarias en un puesto (PL-DIA: solo nacen del día)', () => {
  const horas = catalogo.get('id-hora_ordinaria')!;
  const exigirCon = (cantidad: string | null) => () =>
    exigirConceptosAdmitidos(
      [{ conceptoId: horas.id, valor: null, cantidad }],
      new Map([[horas.id, horas]]),
      sinPrevios,
    );

  it('no se proponen con cantidad fija', () => {
    expect(exigirCon('8.00')).toThrow(ConceptoNoAdmitidoEnPuesto);
    expect(exigirCon(null)).not.toThrow();
  });
});
