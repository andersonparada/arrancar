import { describe, expect, it } from 'vitest';
import { medirLaCorreccion, topesDeLaCorreccion, type CifrasDeLaCorreccion } from './tope-de-la-correccion.js';

const ANTERIOR = {
  fecha: '2026-12-15',
  montoSinReciboCentavos: 60000,
  totalCentavos: 110000,
  excesoCentavos: 0,
  sobreElTopeCentavos: 0,
};

const CIFRAS: CifrasDeLaCorreccion = {
  restoDeSuFechaCentavos: 75000,
  restoDeHoyCentavos: 30000,
  menorHastaHoyCentavos: 30000,
  menorAntesDelAnteriorCentavos: null,
  menorDesdeElAnteriorCentavos: 30000,
};

const corregir = (cifras: CifrasDeLaCorreccion, montoSinReciboCentavos: number, totalCentavos = 110000) =>
  medirLaCorreccion(cifras, ANTERIOR, {
    ...{ fecha: '2026-12-15', montoSinReciboCentavos, totalCentavos },
    mismosRecibos: true,
    recibos: [],
  });

describe('el tope al corregir un depósito', () => {
  it('sin adelantar la fecha no baja de lo que llevaba, ni su total es exceso', () => {
    expect(topesDeLaCorreccion(CIFRAS, ANTERIOR)).toEqual({ topeCentavos: 60000, disponibleCentavos: 110000 });
    expect(corregir(CIFRAS, 60000)).toMatchObject({ excesoCentavos: 0 });
    expect(() => corregir(CIFRAS, 60001)).toThrow(/hasta Q 600\.00/);
  });

  it('con una fecha anterior manda lo que había entre las dos fechas', () => {
    const antes = { ...CIFRAS, restoDeSuFechaCentavos: 0, menorAntesDelAnteriorCentavos: 50000 };
    expect(topesDeLaCorreccion(antes, ANTERIOR)).toEqual({ topeCentavos: 0, disponibleCentavos: 50000 });
  });

  it('un exceso anterior no se borra al corregir la boleta', () => {
    const conExceso = { ...ANTERIOR, excesoCentavos: 30000 };
    const cifras = { ...CIFRAS, menorHastaHoyCentavos: 0, restoDeSuFechaCentavos: 60000 };
    expect(() =>
      medirLaCorreccion(cifras, conExceso, {
        ...{ fecha: '2026-12-15', montoSinReciboCentavos: 60000, totalCentavos: 110000 },
        mismosRecibos: true,
        recibos: [],
      }),
    ).toThrow(/Q 300\.00 más de lo que había guardado/);
  });

  it('con resto negativo se puede repetir lo mismo que llevaba', () => {
    const anterior = { ...ANTERIOR, montoSinReciboCentavos: -30000 };
    const cifras = { ...CIFRAS, restoDeSuFechaCentavos: -10000, menorHastaHoyCentavos: 200000 };
    const nuevo = { fecha: '2026-12-15', montoSinReciboCentavos: -30000, totalCentavos: 50000, recibos: [] };
    expect(medirLaCorreccion(cifras, anterior, { ...nuevo, mismosRecibos: true }).excesoCentavos).toBe(0);
    expect(() => medirLaCorreccion(cifras, anterior, { ...nuevo, mismosRecibos: false })).toThrow(/menor que/);
  });
});
