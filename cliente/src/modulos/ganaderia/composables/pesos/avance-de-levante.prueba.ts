import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { HistorialDePesosDeLote } from '../../servicios/pesajes-de-lote.api';
import { avanceDeLevante, textoDeProyeccion } from './avance-de-levante';

beforeEach(() => setActivePinia(createPinia()));

const historial = (parte: Partial<HistorialDePesosDeLote>): HistorialDePesosDeLote => ({
  pesajes: [],
  gananciaRecienteKg: null,
  pesoMetaKg: null,
  gdpMetaKg: null,
  proyeccion: null,
  ...parte,
});

const pesaje = (pesoPromedioKg: number) =>
  ({ pesoPromedioKg, gananciaDiariaKg: null }) as HistorialDePesosDeLote['pesajes'][number];

describe('avance del plan de levante', () => {
  it('sin pesajes no sabe nada', () => {
    expect(avanceDeLevante(historial({ pesoMetaKg: '450' }))).toMatchObject({
      pesoPromedioKg: null,
      porcentajeDeLaMeta: null,
      gdpPorDebajo: null,
    });
  });

  it('el porcentaje usa el último pesaje y se detiene en 100', () => {
    expect(avanceDeLevante(historial({ pesajes: [pesaje(100), pesaje(300)], pesoMetaKg: '450' }))).toMatchObject({
      pesoPromedioKg: 300,
      porcentajeDeLaMeta: 67,
    });
    expect(avanceDeLevante(historial({ pesajes: [pesaje(500)], pesoMetaKg: '450' })).porcentajeDeLaMeta).toBe(100);
  });

  it('compara la ganancia real con la meta solo si tiene las dos', () => {
    expect(avanceDeLevante(historial({ gananciaRecienteKg: 0.5, gdpMetaKg: '0.700' })).gdpPorDebajo).toBe(true);
    expect(avanceDeLevante(historial({ gananciaRecienteKg: 0.8, gdpMetaKg: '0.700' })).gdpPorDebajo).toBe(false);
    expect(avanceDeLevante(historial({ gananciaRecienteKg: 0.8 })).gdpPorDebajo).toBeNull();
  });
});

describe('texto de la proyección', () => {
  it('cubre sin proyección, meta alcanzada y días por delante', () => {
    expect(textoDeProyeccion(null)).toBe('');
    expect(textoDeProyeccion({ dias: 0, fecha: '2026-12-01' })).toMatch(/Ya alcanz/);
    expect(textoDeProyeccion({ dias: 1, fecha: '2026-12-02' })).toMatch(/en 1 día\)/);
    expect(textoDeProyeccion({ dias: 40, fecha: '2027-01-10' })).toMatch(/en 40 días/);
  });
});
