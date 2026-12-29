import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { NotaDeVenta, NotasDeLaVenta } from '../../servicios/notas-de-venta.api';
import {
  confirmacionDeLaNota,
  conInteres,
  estadoDeLaNotaDeVenta,
  faltasDeLaNota,
  hayAlgoDeNotas,
  hayNotaEnEspera,
  notaNueva,
} from './nota-de-venta';

const datos: NotasDeLaVenta = {
  puedeCrear: true,
  razonParaNo: null,
  tipoDeRebaja: 'NCRE',
  conceptos: [{ id: 'c1', nombre: 'Ventas' }],
  conceptoSugeridoId: 'c1',
  interesPendiente: '12.50',
  lineasPorElegir: [],
  notas: [],
};

describe('nota de débito y rebaja', () => {
  // El formato de los montos sale de la sesión.
  beforeEach(() => setActivePinia(createPinia()));

  it('nace de débito con el concepto de la venta, si sigue activo', () => {
    expect(notaNueva(datos)).toMatchObject({ clase: 'debito', conceptoDeIngresoId: 'c1', interes: false });
    expect(notaNueva({ ...datos, conceptoSugeridoId: 'otro' }).conceptoDeIngresoId).toBe('');
  });

  it('con el interés propone lo pendiente y el motivo, y no deja cobrar más', () => {
    const nota = conInteres({ ...notaNueva(datos), clase: 'rebaja' }, true, datos.interesPendiente);
    expect(nota).toMatchObject({ clase: 'debito', interes: true, monto: '12.50', motivo: 'Intereses por mora' });
    expect(faltasDeLaNota(nota, datos)).toEqual({});
    expect(faltasDeLaNota({ ...nota, monto: '12.51' }, datos).monto).toContain('no puede cobrar más');
    expect(conInteres(nota, false, '12.50').interes).toBe(false);
  });

  it('dice qué falta en cada campo', () => {
    const nueva = { ...notaNueva(datos), conceptoDeIngresoId: '' };
    expect(Object.keys(faltasDeLaNota(nueva, { ...datos, interesPendiente: null }))).toEqual([
      'monto',
      'motivo',
      'conceptoDeIngresoId',
    ]);
  });

  it('con gravado y exento pide la línea que corrige', () => {
    const mezclada = { ...datos, lineasPorElegir: [{ id: 'l1', nombre: 'Maíz' }] };
    const nota = { ...notaNueva(mezclada), monto: '5.00', motivo: 'Flete de la venta' };
    expect(Object.keys(faltasDeLaNota(nota, mezclada))).toEqual(['lineaId']);
    expect(faltasDeLaNota({ ...nota, lineaId: 'l1' }, mezclada)).toEqual({});
  });

  it('cada ventana nueva lleva su propia clave', () => {
    expect(notaNueva(datos).claveDeIdempotencia).not.toBe(notaNueva(datos).claveDeIdempotencia);
  });

  it('el resumen dice el total, el efecto y los avisos del libro', () => {
    const revision = { tipoDte: 'NCRE' as const, total: '112.00', iva: '12.00', avisos: ['Pasaron dos meses.'] };
    const { titulo, mensaje } = confirmacionDeLaNota({ ...notaNueva(datos), clase: 'rebaja' }, revision);
    expect(titulo).toBe('Pedir la nota de crédito');
    expect(mensaje).toContain('saldo a favor');
    expect(mensaje).toContain('Pasaron dos meses.');
  });

  it('el estado dice qué pasó y la sección solo sale si hay algo', () => {
    const rechazada = { estado: 'rechazada', rechazo: 'La SAT no la admite.' } as NotaDeVenta;
    expect(estadoDeLaNotaDeVenta(rechazada)).toContain('La SAT no la admite.');
    expect(hayNotaEnEspera({ ...datos, notas: [{ estado: 'en_tramite' } as NotaDeVenta] })).toBe(true);
    expect(hayAlgoDeNotas({ ...datos, puedeCrear: false })).toBe(false);
    expect(hayAlgoDeNotas(null)).toBe(false);
  });
});
