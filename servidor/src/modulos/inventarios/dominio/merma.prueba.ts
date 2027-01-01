import { describe, expect, it } from 'vitest';
import { bajarMerma, calcularMerma, exigeDictamen, separarMerma, type HechosDeLaMerma } from './merma.js';
import { reglaDeIva } from './regla-de-iva.js';

const hechos = (cambios: Partial<HechosDeLaMerma> = {}): HechosDeLaMerma => ({
  falto: 25_000n,
  vendido: 1_180_000n,
  porcentaje: '2.000',
  respaldo: 'dictamen',
  hayConteoAnterior: true,
  ajustePendiente: false,
  ...cambios,
});

const linea = (id: string, cantidad: bigint) => ({
  id,
  articuloId: 'molida',
  loteId: id,
  cantidad,
  causa: 'sin_causa_exceptuada' as const,
});

describe('merma normal', () => {
  it('el ejemplo del contador: vendió 118 lb, faltaron 2.50 y el 2 % deja 2.36', () => {
    expect(calcularMerma(hechos(), true)).toEqual({ tope: 23_600n, merma: 23_600n, sinMermaPor: null });
    expect(calcularMerma(hechos({ falto: 10_000n }), true).merma).toBe(10_000n);
  });

  it('dice por qué no separa nada', () => {
    const motivo = (cambios: Partial<HechosDeLaMerma>, exige = true) =>
      calcularMerma(hechos(cambios), exige).sinMermaPor;
    expect(motivo({ hayConteoAnterior: false })).toBe('sin_conteo_anterior');
    expect(motivo({ respaldo: 'control' })).toBe('falta_dictamen');
    expect(motivo({ respaldo: 'control' }, false)).toBeNull();
    expect(motivo({ porcentaje: null }, false)).toBe('falta_dictamen');
    expect(motivo({ ajustePendiente: true })).toBe('ajuste_pendiente');
    expect(motivo({ margenPerdido: 'vencido' })).toBe('margen_vencido');
    expect(motivo({ margenPerdido: 'anulado' })).toBe('margen_anulado');
    // Un control vencido no es la razón si de todos modos hacía falta el dictamen.
    expect(motivo({ margenPerdido: 'vencido', respaldo: 'control' })).toBe('falta_dictamen');
    expect(motivo({ vendido: 0n })).toBe('sin_ventas');
  });

  it('exige dictamen con débito de IVA, ISR sobre utilidades o sin datos fiscales', () => {
    expect(exigeDictamen(null, null)).toBe(true);
    expect(exigeDictamen('general', 'opcional_simplificado')).toBe(true);
    expect(exigeDictamen('no_afiliado', 'utilidades')).toBe(true);
    expect(exigeDictamen('pequeno_contribuyente', null)).toBe(false);
  });

  it('separa entre las líneas, partiendo a lo sumo una', () => {
    const separadas = separarMerma([linea('a', -10_000n), linea('b', -15_000n)], new Map([['molida', 23_600n]]));
    expect(separadas.map((l) => [l.id, l.cantidad, l.causa])).toEqual([
      ['a', -10_000n, 'merma_normal'],
      ['b', -13_600n, 'merma_normal'],
      ['b', -1_400n, 'sin_causa_exceptuada'],
    ]);
  });

  it('al bajar la merma pasa el resto a faltante y nunca la sube', () => {
    const merma = { ...linea('a', -23_600n), causa: 'merma_normal' as const };
    expect(bajarMerma([merma], new Map([['molida', 20_000n]]))).toEqual({
      cambios: [{ id: 'a', cantidad: -20_000n, causa: 'merma_normal' }],
      nuevas: [{ articuloId: 'molida', loteId: 'a', cantidad: -3_600n }],
    });
    expect(bajarMerma([merma], new Map()).cambios).toEqual([
      { id: 'a', cantidad: -23_600n, causa: 'sin_causa_exceptuada' },
    ]);
    expect(bajarMerma([merma], new Map([['molida', 99_000n]]))).toEqual({ cambios: [], nuevas: [] });
  });

  it('el IVA de la merma depende del artículo, no del dictamen', () => {
    const iva = (regimen: string, perecedero: boolean) =>
      reglaDeIva(regimen, { tipo: 'merma_normal', perecedero, conSoporte: false });
    expect(iva('general', true)).toMatchObject({ requiereFactura: false, porConfirmar: true });
    expect(iva('general', false)).toEqual({ requiereFactura: true, avisos: [] });
    expect(iva('pequeno_contribuyente', false)).toEqual({ requiereFactura: false, avisos: [] });
  });
});
