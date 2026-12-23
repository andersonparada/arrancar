import { describe, expect, it } from 'vitest';
import type { Venta } from '../servicios/ventas.api';
import {
  conCausa,
  llevaMercaderia,
  mercaderiaPedida,
  RESPUESTA_VACIA,
  resumenDeMercaderia,
} from './mercaderia-de-anulacion';

const venta = (...estados: string[]) =>
  ({ lineas: estados.map((estadoDeDescarga) => ({ estadoDeDescarga })) }) as unknown as Venta;

describe('mercadería al anular', () => {
  it('solo pregunta si hay algo descargado o por descargar', () => {
    expect(llevaMercaderia(venta('no_aplica'))).toBe(false);
    expect(llevaMercaderia(venta('no_aplica', 'hecha'))).toBe(true);
    expect(llevaMercaderia(venta('pendiente'))).toBe(true);
  });

  it('manda las causas solo si no volvió, y nada si la respuesta está incompleta', () => {
    const volvio = { volvio: true, causa: 'merma', causaConcreta: 'robo_o_hurto' } as const;
    expect(mercaderiaPedida(venta('hecha'), volvio)).toEqual({ volvio: true, causa: null, causaConcreta: null });
    expect(mercaderiaPedida(venta('hecha'), { ...RESPUESTA_VACIA, volvio: false })).toBeNull();
    expect(mercaderiaPedida(venta('no_aplica'), { ...RESPUESTA_VACIA, volvio: true })).toBeNull();
  });

  it('la merma trae su causa predeterminada y la salida especial la exige', () => {
    const no = { ...RESPUESTA_VACIA, volvio: false };
    expect(mercaderiaPedida(venta('hecha'), conCausa(no, 'merma'))?.causaConcreta).toBe('sin_causa_exceptuada');
    const especial = conCausa(no, 'salida_especial');
    expect(mercaderiaPedida(venta('hecha'), especial)).toBeNull();
    expect(mercaderiaPedida(venta('hecha'), { ...especial, causaConcreta: 'muestra' })).not.toBeNull();
    expect(mercaderiaPedida(venta('hecha'), conCausa(no, 'error_de_registro'))).not.toBeNull();
  });

  it('dice qué pasa con el inventario y con lo pendiente', () => {
    const merma = conCausa({ ...RESPUESTA_VACIA, volvio: false }, 'merma');
    expect(resumenDeMercaderia(venta('hecha'), merma)).toContain('todavía figurará');
    expect(resumenDeMercaderia(venta('pendiente'), { ...RESPUESTA_VACIA, volvio: true })).toContain(
      'ya no se descargará',
    );
    expect(resumenDeMercaderia(venta('hecha'), RESPUESTA_VACIA)).toBeNull();
  });
});
