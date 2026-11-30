import { describe, expect, it } from 'vitest';
import type { MarcoDelEjercicio } from '../servicios/marcos.api';
import {
  esEjercicioValido,
  formularioDeMarcoInicial,
  MARCOS_A_ELEGIR,
  nombreDelMarco,
  resumenDelCambioDeMarco,
  solicitudDeMarco,
  vigenciasDeMarcos,
} from './edicion-de-marco';

const fila = (desdeEjercicio: number): MarcoDelEjercicio => ({
  desdeEjercicio,
  marco: 'niif_pymes',
  edicion: '2015',
  rotulo: 'r',
});

describe('edición del marco contable', () => {
  it('abre con el marco por omisión de la instalación y la edición sin elegir', () => {
    expect(formularioDeMarcoInicial(2026, 'base_fiscal')).toEqual({
      ejercicio: 2026,
      marco: 'base_fiscal',
      edicion: null,
    });
  });

  it('la edición solo viaja con NIIF Pymes y cuando se eligió', () => {
    expect(solicitudDeMarco({ ejercicio: 2026, marco: 'base_fiscal', edicion: '2015' })).toEqual({
      marco: 'base_fiscal',
    });
    expect(solicitudDeMarco({ ejercicio: 2026, marco: 'niif_pymes', edicion: null })).toEqual({ marco: 'niif_pymes' });
    expect(solicitudDeMarco({ ejercicio: 2026, marco: 'niif_pymes', edicion: '2025' })).toEqual({
      marco: 'niif_pymes',
      edicion: '2025',
    });
  });

  it('ofrece los marcos en orden alfabético', () => {
    const textos = MARCOS_A_ELEGIR.map((m) => m.texto);
    expect(textos).toEqual([...textos].sort((a, b) => a.localeCompare(b, 'es')));
  });

  it('dice cuánto dura cada marco según el que sigue', () => {
    const filas = vigenciasDeMarcos([fila(2027), fila(2024)]);
    expect(filas.map((f) => f.vigencia)).toEqual(['2024 a 2026', 'Desde 2027']);
  });

  it('resume el cambio con el ejercicio y el nombre del marco', () => {
    const resumen = resumenDelCambioDeMarco({ ejercicio: 2027, marco: 'niif_pymes', edicion: '2025' });
    expect(resumen).toContain('ejercicio 2027');
    expect(resumen).toContain('NIIF para las Pymes, edición 2025');
    expect(resumenDelCambioDeMarco({ ejercicio: 2027, marco: 'base_fiscal', edicion: '2025' })).toContain(
      'Base fiscal',
    );
  });

  it('nombra los marcos', () => {
    expect(nombreDelMarco('niif_pymes', null)).toBe('NIIF para las Pymes');
  });

  it('acepta solo ejercicios que el servidor aceptaría', () => {
    expect(esEjercicioValido(2026)).toBe(true);
    expect(esEjercicioValido(1999)).toBe(false);
    expect(esEjercicioValido(2026.5)).toBe(false);
    expect(esEjercicioValido(Number.NaN)).toBe(false);
  });
});
