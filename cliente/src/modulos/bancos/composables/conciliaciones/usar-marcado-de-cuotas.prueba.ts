import { describe, expect, it } from 'vitest';
import type { CuotaConMarca } from '../../servicios/conciliaciones.api';
import { cuotasConMarca, idsDeCuotasMarcadas } from './usar-marcado-de-cuotas';

const cuota = (id: string, marcada: boolean): CuotaConMarca => ({
  id,
  movimientoId: 'cargo',
  numero: 1,
  totalDeCuotas: 3,
  fecha: '2026-01-05',
  monto: '100.00',
  beneficiario: null,
  referencia: null,
  marcada,
});

describe('idsDeCuotasMarcadas', () => {
  it('toma solo las que llegaron marcadas', () => {
    expect(idsDeCuotasMarcadas([cuota('a', true), cuota('b', false), cuota('c', true)])).toEqual(new Set(['a', 'c']));
  });
});

describe('cuotasConMarca', () => {
  it('muestra la marca local, no la del servidor', () => {
    const resultado = cuotasConMarca([cuota('a', true), cuota('b', false)], new Set(['b']));
    expect(resultado.map((c) => c.marcada)).toEqual([false, true]);
  });

  it('no muta las cuotas originales', () => {
    const original = cuota('a', true);
    cuotasConMarca([original], new Set());
    expect(original.marcada).toBe(true);
  });
});
