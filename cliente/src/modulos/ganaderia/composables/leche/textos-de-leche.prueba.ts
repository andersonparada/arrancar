import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ordeno } from '../../servicios/leche.api';
import { especiePorOmisionDeOrdeno, especiesDeOrdeno, resumenDeDestinos, resumenDeEntregas } from './textos-de-leche';

const ordeno: Ordeno = {
  id: 'o1',
  localidadId: 'f1',
  fecha: '2026-12-01',
  especie: 'bovino',
  turno: 'manana',
  hembrasOrdenadas: null,
  litrosTotales: '100.00',
  litrosEntregados: '80.00',
  litrosATerneros: '15.00',
  litrosConsumoInterno: '0.00',
  litrosDescartados: '5.00',
  litrosMerma: '0.00',
  observaciones: null,
  entregas: [{ id: 'e1', compradorId: null, comprador: 'La planta', litros: '80.00', referencia: null }],
};

describe('textos de la leche', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('resume solo los destinos que no son cero', () => {
    const resumen = resumenDeDestinos(ordeno);
    expect(resumen).toContain('Entregada');
    expect(resumen).toContain('Terneros');
    expect(resumen).toContain('Descartada');
    expect(resumen).not.toContain('Merma');
    expect(resumen).not.toContain('Consumo');
  });

  it('dice a quién se entregó', () => {
    expect(resumenDeEntregas(ordeno)).toContain('La planta');
  });

  it('ofrece solo las especies habilitadas que se ordeñan, y la del ordeño aunque ya no esté habilitada', () => {
    expect(especiesDeOrdeno(['bovino', 'porcino'])).toEqual(['bovino']);
    expect(especiesDeOrdeno(['bovino'], 'caprino')).toEqual(['bovino', 'caprino']);
  });
});

describe('especie por omisión del ordeño', () => {
  it('es la primera habilitada que se ordeña, no siempre bovino', () => {
    expect(especiePorOmisionDeOrdeno(['bubalino'])).toBe('bubalino');
    expect(especiePorOmisionDeOrdeno(['porcino', 'caprino', 'ovino'])).toBe('ovino');
    expect(especiePorOmisionDeOrdeno(['bovino', 'bubalino'])).toBe('bovino');
    expect(especiePorOmisionDeOrdeno([])).toBe('bovino');
  });
});
