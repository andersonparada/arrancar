import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ayudaDeCantidadEvaluada,
  datosDeDeterioro,
  edicionDeDeterioroNueva,
  erroresDeDeterioro,
  esUltimoDiaDelMes,
  ultimoDiaDelMesAnterior,
} from './edicion-de-deterioro';

describe('fechas del deterioro', () => {
  it('propone el último día del mes anterior', () => {
    expect(ultimoDiaDelMesAnterior(new Date(2026, 2, 15))).toBe('2026-02-28');
    expect(ultimoDiaDelMesAnterior(new Date(2026, 0, 3))).toBe('2025-12-31');
    expect(ultimoDiaDelMesAnterior(new Date(2024, 2, 1))).toBe('2024-02-29');
  });

  it('reconoce el último día de un mes', () => {
    expect(esUltimoDiaDelMes('2026-02-28')).toBe(true);
    expect(esUltimoDiaDelMes('2026-02-27')).toBe(false);
    expect(esUltimoDiaDelMes('')).toBe(false);
  });
});

describe('ventana de deterioro', () => {
  const llena = {
    ...edicionDeDeterioroNueva(new Date(2026, 2, 15)),
    articuloId: 'a1',
    cantidadEvaluada: ' 10.5 ',
    valorNetoRealizableUnitario: '3.25',
    motivo: ' Producto dañado ',
  };

  it('abre con la fecha del último cierre', () => {
    expect(edicionDeDeterioroNueva(new Date(2026, 2, 15)).fecha).toBe('2026-02-28');
  });

  it('dice cómo corregir cada campo', () => {
    const errores = erroresDeDeterioro({ ...edicionDeDeterioroNueva(new Date(2026, 2, 15)), fecha: '2026-02-10' });
    expect(Object.keys(errores).sort()).toEqual([
      'articuloId',
      'cantidadEvaluada',
      'fecha',
      'motivo',
      'valorNetoRealizableUnitario',
    ]);
    expect(errores.fecha).toContain('último día');
  });

  it('acepta cantidad cero para revertir un artículo sin existencia', () => {
    expect(erroresDeDeterioro({ ...llena, cantidadEvaluada: '0' })).toEqual({});
  });

  it('rechaza decimales de más', () => {
    expect(erroresDeDeterioro({ ...llena, cantidadEvaluada: '1.23456' }).cantidadEvaluada).toBeDefined();
    expect(
      erroresDeDeterioro({ ...llena, valorNetoRealizableUnitario: '1.1234567' }).valorNetoRealizableUnitario,
    ).toBeDefined();
  });

  it('manda los textos limpios y sin monto', () => {
    expect(datosDeDeterioro(llena)).toEqual({
      articuloId: 'a1',
      fecha: '2026-02-28',
      cantidadEvaluada: '10.5',
      valorNetoRealizableUnitario: '3.25',
      motivo: 'Producto dañado',
    });
  });
});

describe('ayuda de la cantidad evaluada', () => {
  beforeEach(() => setActivePinia(createPinia()));
  it('dice que debe coincidir con el kardex y que el conteo distinto va por ajuste', () => {
    const ayuda = ayudaDeCantidadEvaluada('100');
    expect(ayuda).toContain('igual a la existencia del kardex');
    expect(ayuda).toContain('registre primero el ajuste');
    expect(ayuda).not.toContain('corríjala');
  });
  it('sin sugerencia también explica la regla', () => {
    expect(ayudaDeCantidadEvaluada(null)).toContain('registre primero el ajuste');
  });
});
