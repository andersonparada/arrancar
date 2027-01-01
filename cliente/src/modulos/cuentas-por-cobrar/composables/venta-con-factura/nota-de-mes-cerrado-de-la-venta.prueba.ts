import { describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import { notaDeMesCerradoDeLaVenta } from './nota-de-mes-cerrado-de-la-venta';

const NOTA = 'Registrada con diciembre ya cerrado. Su partida está en enero.';
const fecha = '2026-12-20';
const partidaEn = '2027-01-01';

const notaDe = (venta: object) => notaDeMesCerradoDeLaVenta(venta as Venta);

describe('la nota de mes cerrado en la ficha de la venta', () => {
  it('sale con la factura propia y con la ligada', () => {
    expect(notaDe({ factura: { fechaDeEmision: fecha, partidaEn } })).toBe(NOTA);
    expect(notaDe({ factura: null, facturaLigada: { fecha, partidaEn } })).toBe(NOTA);
  });

  it('sin factura o con el mes abierto no dice nada', () => {
    expect(notaDe({ factura: null, facturaLigada: null })).toBeNull();
    expect(notaDe({ factura: { fechaDeEmision: fecha, partidaEn: null } })).toBeNull();
  });
});
