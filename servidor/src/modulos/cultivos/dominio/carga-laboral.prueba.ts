import { describe, expect, it } from 'vitest';
import {
  baseDelJornal,
  costoDeLabor,
  costoDeMedios,
  factorAplicado,
  repartirEntreTrabajadores,
  type ParametrosDeJornal,
} from './carga-laboral.js';

// Tarifa Q100 con Q8.22 de bonificación; 30.55 % de prestaciones y 12.67 % de cuotas patronales.
const parametros: ParametrosDeJornal = {
  tarifaCentavos: 10000,
  bonificacionCentavos: 822,
  factorDePrestaciones: 3055,
  factorDeCuotasPatronales: 1267,
};

describe('costo de los jornales', () => {
  it('multiplica los medios jornales por la tarifa', () => {
    expect(costoDeMedios(5, 10000)).toBe(25000);
    expect(costoDeMedios(1, 3333)).toBe(1667);
  });

  it('la base es la tarifa sin la bonificación y nunca baja de cero', () => {
    expect(baseDelJornal(parametros)).toBe(9178);
    expect(baseDelJornal({ ...parametros, bonificacionCentavos: 20000 })).toBe(0);
  });
});

describe('carga laboral', () => {
  it('las prestaciones son para todos y las cuotas solo para los afiliados, sobre la base sin bonificación', () => {
    const carga = costoDeLabor(parametros, { medios: 10, mediosConIgss: 4 });

    expect(carga.costoCentavos).toBe(50000);
    // 5 jornales × 91.78 × 30.55 % = 140.19 ; 2 jornales × 91.78 × 12.67 % = 23.26
    expect(carga.prestacionesCentavos).toBe(14019);
    expect(carga.cuotasPatronalesCentavos).toBe(2326);
  });

  it('con los factores en cero no hay carga', () => {
    const carga = costoDeLabor(
      { ...parametros, factorDePrestaciones: 0, factorDeCuotasPatronales: 0 },
      { medios: 10, mediosConIgss: 10 },
    );

    expect([carga.prestacionesCentavos, carga.cuotasPatronalesCentavos]).toEqual([0, 0]);
  });

  it('un trabajador no afiliado lleva solo el factor de las prestaciones', () => {
    expect(factorAplicado(parametros, false)).toBe(3055);
    expect(factorAplicado(parametros, true)).toBe(4322);
  });

  it('no pierde precisión con cantidades grandes', () => {
    const grande = costoDeLabor(
      { ...parametros, tarifaCentavos: 99_999_999_999, bonificacionCentavos: 0 },
      { medios: 20000, mediosConIgss: 20000 },
    );

    expect(grande.costoCentavos).toBe(999_999_999_990_000);
  });
});

describe('detalle por trabajador', () => {
  it('suma exactamente lo de la labor: el último renglón absorbe el redondeo', () => {
    const trabajadores = [
      { medios: 1, afiliado: true },
      { medios: 1, afiliado: true },
      { medios: 1, afiliado: false },
    ];
    const total = costoDeLabor(parametros, { medios: 3, mediosConIgss: 2 });

    const filas = repartirEntreTrabajadores(parametros, trabajadores);
    const suma = (campo: keyof (typeof filas)[number]) => filas.reduce((acumulado, fila) => acumulado + fila[campo], 0);

    expect(suma('costoCentavos')).toBe(total.costoCentavos);
    expect(suma('prestacionesCentavos')).toBe(total.prestacionesCentavos);
    expect(suma('cuotasPatronalesCentavos')).toBe(total.cuotasPatronalesCentavos);
  });

  it('el no afiliado no lleva cuotas', () => {
    const filas = repartirEntreTrabajadores(parametros, [
      { medios: 2, afiliado: true },
      { medios: 2, afiliado: false },
    ]);

    expect(filas[1]?.cuotasPatronalesCentavos).toBe(0);
    expect(filas[0]?.cuotasPatronalesCentavos).toBeGreaterThan(0);
  });

  it('el redondeo nunca deja un renglón negativo y la suma sigue cuadrando', () => {
    const chica = { ...parametros, tarifaCentavos: 1, bonificacionCentavos: 0 };
    const trabajadores = Array.from({ length: 5 }, () => ({ medios: 1, afiliado: true }));
    const total = costoDeLabor(chica, { medios: 5, mediosConIgss: 5 });

    const filas = repartirEntreTrabajadores(chica, trabajadores);

    expect(filas.every((fila) => fila.costoCentavos >= 0)).toBe(true);
    expect(filas.reduce((suma, fila) => suma + fila.costoCentavos, 0)).toBe(total.costoCentavos);
  });
});
