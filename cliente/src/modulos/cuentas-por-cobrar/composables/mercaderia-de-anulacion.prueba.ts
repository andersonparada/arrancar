import { describe, expect, it } from 'vitest';
import type { Venta } from '../servicios/ventas.api';
import { llevaMercaderia, mercaderiaPedida, resumenDeMercaderia } from './mercaderia-de-anulacion';

const venta = (...estados: string[]) =>
  ({ lineas: estados.map((estadoDeDescarga) => ({ estadoDeDescarga })) }) as unknown as Venta;

describe('mercadería al anular', () => {
  it('solo pregunta si hay algo descargado o por descargar', () => {
    expect(llevaMercaderia(venta('no_aplica'))).toBe(false);
    expect(llevaMercaderia(venta('no_aplica', 'hecha'))).toBe(true);
    expect(llevaMercaderia(venta('pendiente'))).toBe(true);
  });

  it('manda la causa solo si no volvió, y nada si la respuesta está incompleta', () => {
    expect(mercaderiaPedida(venta('hecha'), { volvio: true, causa: 'merma' })).toEqual({ volvio: true, causa: null });
    expect(mercaderiaPedida(venta('hecha'), { volvio: false, causa: null })).toBeNull();
    expect(mercaderiaPedida(venta('no_aplica'), { volvio: true, causa: null })).toBeNull();
  });

  it('dice qué pasa con el inventario y con lo pendiente', () => {
    expect(resumenDeMercaderia(venta('hecha'), { volvio: false, causa: 'merma' })).toContain('sigue fuera');
    expect(resumenDeMercaderia(venta('pendiente'), { volvio: true, causa: null })).toContain('ya no se descargará');
    expect(resumenDeMercaderia(venta('hecha'), { volvio: null, causa: null })).toBeNull();
  });
});
