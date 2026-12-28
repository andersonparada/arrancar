import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { edicionInicial, efectoDelCambio, erroresDeCierre, fechaMaxima } from './edicion-de-cierre';

describe('edición del cierre de Ganadería', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('al cerrar propone el último corte sin cerrar y al reabrir no propone fecha', () => {
    expect(edicionInicial('cerrar', '2026-12-22', { cerradoHasta: null }).fecha).toBe('2026-06-30');
    expect(edicionInicial('cerrar', '2026-12-22', { cerradoHasta: '2026-06-30' }).fecha).toBe('');
    expect(edicionInicial('reabrir', '2026-12-22', { cerradoHasta: '2026-06-30' })).toEqual({
      modo: 'reabrir',
      fecha: '',
      motivo: '',
    });
  });

  it('el calendario llega hasta hoy al cerrar y hasta el día antes del cierre al reabrir', () => {
    expect(fechaMaxima('cerrar', '2026-12-22', '2026-06-30')).toBe('2026-12-22');
    expect(fechaMaxima('reabrir', '2026-12-22', '2026-07-01')).toBe('2026-06-30');
  });

  it('pide la fecha, y al reabrir un motivo de 10 a 300 letras sin contar los espacios de las orillas', () => {
    expect(erroresDeCierre({ modo: 'cerrar', fecha: '', motivo: '' })).toEqual({ fecha: 'Escoja la fecha.' });
    expect(erroresDeCierre({ modo: 'cerrar', fecha: '2026-06-30', motivo: '' })).toEqual({});
    const reabrir = (motivo: string) => erroresDeCierre({ modo: 'reabrir', fecha: '2026-03-31', motivo });
    expect(reabrir('  corto     ')).toHaveProperty('motivo');
    expect(reabrir('a'.repeat(301))).toHaveProperty('motivo');
    expect(reabrir('Faltó una compra de marzo')).toEqual({});
  });

  it('explica el efecto según se cierre o se reabra', () => {
    expect(efectoDelCambio({ modo: 'cerrar', fecha: '' })).toContain('Escoja la fecha');
    expect(efectoDelCambio({ modo: 'cerrar', fecha: '2026-06-30' })).toContain('ya no se podrán registrar');
    expect(efectoDelCambio({ modo: 'reabrir', fecha: '2026-03-31' })).toContain('otra vez');
  });
});

describe('la fecha propuesta al cerrar y el inicio de la empresa', () => {
  it('queda vacía si el corte es anterior al inicio', () => {
    expect(edicionInicial('cerrar', '2026-12-22', { cerradoHasta: null, fechaDeInicio: '2026-12-01' }).fecha).toBe('');
  });
});
