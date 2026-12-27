import { describe, expect, it } from 'vitest';
import { exigirSalidaTrasElAlta, exigirSalidaTrasElUltimoMovimiento } from './salida-tras-el-alta.js';

const animal = { arete: 'A-7', nombre: null, diio: null, fechaDeAlta: '2026-03-10' };
const venta = { fecha: '2026-03-01', tipo: 'venta' as const };

describe('una salida anterior al alta o al último movimiento', () => {
  it('de una venta habla de la venta, dice de qué animal y marca la fecha', () => {
    expect(() => exigirSalidaTrasElAlta(venta, animal)).toThrow(
      expect.objectContaining({
        message: 'La venta no puede ser anterior al alta del animal A-7 (2026-03-10).',
        detalles: { campo: 'fecha' },
      }),
    );
  });

  it('de otra baja habla de la baja, y sin arete usa el nombre', () => {
    const otra = { ...venta, tipo: 'muerte' as const };
    expect(() =>
      exigirSalidaTrasElUltimoMovimiento(otra, { ...animal, arete: null, nombre: 'Luna' }, '2026-04-01'),
    ).toThrow('La baja no puede ser anterior al 2026-04-01, último movimiento de Luna.');
  });

  it('el mismo día del alta se puede', () => {
    expect(() => exigirSalidaTrasElAlta({ ...venta, fecha: '2026-03-10' }, animal)).not.toThrow();
  });
});
