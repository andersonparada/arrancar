import { describe, expect, it } from 'vitest';
import { medirElDeposito, topesDelDeposito, type CifrasDelDeposito } from './tope-del-deposito.js';

/** El caso del representante: el depósito del 15/12 se anota el 10/01. */
const TARDE: CifrasDelDeposito = {
  restoDeSuFechaCentavos: 75000,
  restoDeHoyCentavos: 30000,
  menorSaldoCentavos: 30000,
  restosPosterioresCentavos: [],
};

const medir = (montoSinReciboCentavos: number, motivo?: string, cifras = TARDE) =>
  medirElDeposito(cifras, {
    fecha: '2026-12-15',
    montoSinReciboCentavos,
    totalCentavos: montoSinReciboCentavos + 10000,
    motivo,
  });

describe('el tope de un depósito anotado tarde', () => {
  it('hasta el tope de hoy no pide nada', () => {
    const cifras = { ...TARDE, menorSaldoCentavos: 40000 };
    expect(medir(30000, undefined, cifras)).toEqual({
      excesoCentavos: 0,
      sobreElTopeCentavos: 0,
      motivoDeExceso: null,
    });
  });

  it('entre el tope de hoy y el de su fecha pide motivo y no lo suma con el exceso', () => {
    const cifras = { ...TARDE, menorSaldoCentavos: 85000 };
    cifras.restoDeHoyCentavos = 30000;
    expect(() => medir(75000, undefined, cifras)).toThrow(/Q450\.00 más de lo que hay hoy/);
    expect(medir(75000, 'Se depositó ese día', cifras)).toMatchObject({
      excesoCentavos: 0,
      sobreElTopeCentavos: 45000,
    });
    expect(() => medir(75001, 'Se depositó ese día', cifras)).toThrow(/hasta Q750\.00/);
  });

  it('un depósito posterior baja el tope de la fecha y lo dice', () => {
    const topes = topesDelDeposito({ ...TARDE, restosPosterioresCentavos: [40000] });
    expect(topes).toMatchObject({ deHoyCentavos: 30000, deSuFechaCentavos: 40000, limitaUnDepositoPosterior: true });
  });

  it('lo que pasa de lo guardado se anota como exceso', () => {
    expect(medir(30000, 'Recibos ya devueltos')).toMatchObject({ excesoCentavos: 10000, sobreElTopeCentavos: 0 });
  });

  it('con resto negativo solo se puede ir de ese resto a cero', () => {
    const cifras = { ...TARDE, restoDeSuFechaCentavos: -30000, menorSaldoCentavos: 100000 };
    expect(topesDelDeposito(cifras)).toMatchObject({ deSuFechaCentavos: 0, minimoCentavos: -30000 });
    expect(() => medir(-30001, undefined, cifras)).toThrow(/no puede ser menor/);
  });
});
