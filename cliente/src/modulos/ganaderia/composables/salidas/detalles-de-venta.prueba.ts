import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import { detallesDeVenta } from './detalles-de-salidas';

const venta = {
  fecha: '2026-03-01',
  cliente: 'Don Luis',
  cabezas: 1,
  estado: 'vigente',
  precioPorKg: '27.5578',
  precioTotal: '5000.00',
  moneda: 'GTQ',
} as unknown as Venta;

beforeEach(() => setActivePinia(createPinia()));

describe('la ficha de una venta de ganado', () => {
  it('muestra el total tal como se escribió y el precio en la unidad de la empresa', () => {
    const detalles = detallesDeVenta(venta, { mostrar: () => '', unidad: 'lb' }, null);
    const valor = (etiqueta: string) => detalles.find((detalle) => detalle.etiqueta === etiqueta)?.valor;
    expect(valor('Precio total')).toContain('5,000.00');
    expect(valor('Precio por libra')).toContain('12.50');
  });
});
