import { describe, expect, it } from 'vitest';
import { pisoDeLey } from './pago-aparte.js';
import { tarifasDeLasLabores, type LaborDelPago } from './tarifas-de-las-labores.js';

const labor = (datos: Partial<LaborDelPago>): LaborDelPago => ({
  forma: 'hora',
  horas: 800,
  precio: '25.00',
  precioPendiente: false,
  parte: '1.0000',
  ...datos,
});
const DESCANSO = { jornada: 800, esperan: null };

describe('el precio de la labor en lo menos de ley', () => {
  it('por hora es su precio, y por día con precio propio, su precio entre la jornada', () => {
    const porDia = labor({ forma: 'dia', horas: null, precio: '200.00' });

    expect(pisoDeLey(800, tarifasDeLasLabores([labor({})], DESCANSO).tarifas)).toBe(30_000);
    expect(pisoDeLey(800, tarifasDeLasLabores([porDia], DESCANSO).tarifas)).toBe(30_000);
  });

  it('no cuentan el destajo, lo que se suma al jornal ni la que usa el jornal', () => {
    const labores = [
      labor({ forma: 'destajo', horas: null }),
      labor({ forma: 'dia', horas: null, parte: '0.0000' }),
      labor({ forma: 'dia', horas: null, precio: null }),
    ];

    expect(tarifasDeLasLabores(labores, DESCANSO)).toEqual({ tarifas: [], sinPrecio: false });
  });

  it('en horas extra mandan las labores donde quedaron; escritas aparte, todas', () => {
    const labores = [labor({ horas: 800, precio: '40.00' }), labor({ horas: 600, precio: '10.00' })];
    const porDia = [labor({ forma: 'dia', horas: null, precio: '200.00' })];

    expect(tarifasDeLasLabores(labores, { jornada: 800, esperan: 200 }).tarifas).toEqual([
      { centavos: 1000, horas: 100 },
    ]);
    expect(tarifasDeLasLabores(porDia, { jornada: 800, esperan: 200 }).tarifas).toEqual([
      { centavos: 20_000, horas: 800 },
    ]);
  });

  it('dice si a una le falta su precio', () => {
    const pendiente = labor({ precio: null, precioPendiente: true });

    expect(tarifasDeLasLabores([pendiente], DESCANSO)).toEqual({ tarifas: [], sinPrecio: true });
  });
});
