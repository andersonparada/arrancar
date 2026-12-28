import { describe, expect, it } from 'vitest';
import { aEntero } from '../fraccion.js';
import { sumaEnLaVentana } from './promedios.js';

const PRIMERA = '00000000-0000-4000-8000-000000000001';
const SEGUNDA = '00000000-0000-4000-8000-000000000002';

/** Q3,000.00 a jornal en un recibo del mes, a nombre de la segunda: del 1 al 9 y del 16 al 31 (9 y 16 días). */
const recibo = {
  relacionId: SEGUNDA,
  desde: '2027-03-01',
  hasta: '2027-03-31',
  baseOrdinaria: 300_000,
  baseVacaciones: 300_000,
  tramosCubiertos: [
    { relacionId: PRIMERA, desde: '2027-03-01', hasta: '2027-03-09' },
    { relacionId: SEGUNDA, desde: '2027-03-16', hasta: '2027-03-31' },
  ],
};
const primera = { relacionId: PRIMERA, desde: '2027-01-04', hasta: '2027-03-09' };
/** Terminó después de aprobada la planilla del mes. */
const segunda = { relacionId: SEGUNDA, desde: '2027-03-16', hasta: '2027-03-27' };

const ganado = (cadena: (typeof primera)[], hasta: string): number =>
  aEntero(
    sumaEnLaVentana([recibo], {
      ventana: { desde: '2026-12-01', hasta },
      base: 'baseOrdinaria',
      cadena,
    }),
  );

describe('un recibo mensual que paga dos relaciones', () => {
  it('con la antigüedad cortada cada finiquito toma su parte y entre los dos suman el recibo', () => {
    expect(ganado([primera], '2027-03-09')).toBe(108_000);
    expect(ganado([segunda], '2027-03-27')).toBe(192_000);
  });

  it('con la antigüedad conservada la primera toma lo suyo y la segunda ve el mes entero', () => {
    expect(ganado([primera, segunda], '2027-03-09')).toBe(108_000);
    expect(ganado([primera, segunda], '2027-03-27')).toBe(300_000);
  });
});
