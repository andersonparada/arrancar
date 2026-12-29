import { describe, expect, it } from 'vitest';
import { proximoIntento, puedeReenviarseDesde } from './plazos.js';

const ahora = new Date('2027-01-04T10:00:00Z');
const minutos = [1, 2, 5];
const enMinutos = (fecha: Date) => (fecha.getTime() - ahora.getTime()) / 60_000;

describe('plazos del envío', () => {
  it('espera cada vez más, repite el último y reparte con azar', () => {
    const espera = (intentos: number, azar = 0) => enMinutos(proximoIntento(ahora, { minutos, intentos, azar }));

    expect([0, 1, 2, 3, 9].map((n) => espera(n))).toEqual([1, 1, 2, 5, 5]);
    expect(espera(3, 1)).toBeCloseTo(6);
  });

  it('nunca antes de lo que pida el certificador', () => {
    const pedido = proximoIntento(ahora, { minutos, intentos: 1, azar: 0, reintentarEnSegundos: 600 });

    expect(enMinutos(pedido)).toBe(10);
  });

  it('el margen para reenviar cuenta desde el último envío', () => {
    expect(enMinutos(puedeReenviarseDesde(ahora, 5))).toBe(5);
    expect(puedeReenviarseDesde(null, 5).getTime()).toBeLessThan(ahora.getTime());
  });
});
