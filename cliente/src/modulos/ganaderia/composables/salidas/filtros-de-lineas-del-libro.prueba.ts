import { describe, expect, it } from 'vitest';
import { filtrosDeLineas, moverFecha, rangoInicialDeLineas } from './filtros-de-lineas-del-libro';

describe('filtros de las líneas del libro', () => {
  it('mueve fechas cruzando mes y año', () => {
    expect(moverFecha('2026-01-10', -30)).toBe('2025-12-11');
    expect(moverFecha('2026-02-20', 30)).toBe('2026-03-22');
  });

  it('el rango inicial rodea la fecha de la compra, y sin fecha queda vacío', () => {
    expect(rangoInicialDeLineas('2026-06-15')).toEqual({ desde: '2026-05-16', hasta: '2026-07-15' });
    expect(rangoInicialDeLineas(undefined)).toEqual({ desde: '', hasta: '' });
  });

  it('solo manda lo que tiene valor', () => {
    expect(filtrosDeLineas(null, { desde: '', hasta: '' })).toEqual({});
    expect(filtrosDeLineas('t1', { desde: '2026-05-01', hasta: '' })).toEqual({ terceroId: 't1', desde: '2026-05-01' });
  });

  it('busca por el nombre del proveedor solo cuando no se limita al vendedor de la compra', () => {
    const rango = { desde: '', hasta: '', texto: '  Vecina ' };
    expect(filtrosDeLineas(undefined, rango)).toEqual({ texto: 'Vecina' });
    expect(filtrosDeLineas('t1', rango)).toEqual({ terceroId: 't1' });
  });
});
