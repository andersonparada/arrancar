import { describe, expect, it } from 'vitest';
import * as recargo from './pago-con-recargo.js';

/** Jornal de Q130 en una jornada de 8 h y un mínimo diario de Q120. */
const JORNAL = { centavos: 13_000, horas: 800 };
const MINIMO = { centavos: 12_000, horas: 800 };

const labor = (cambios: Partial<recargo.LaborDelRecargo>): recargo.LaborDelRecargo => ({
  forma: 'dia',
  seSumaAlDia: false,
  parte: 10_000,
  horas: null,
  cantidad: null,
  precio: null,
  precioPendiente: false,
  ...cambios,
});

const dia = (cambios: Partial<recargo.DiaConRecargo> = {}): recargo.DiaConRecargo => ({
  labores: [labor({})],
  parte: 10_000,
  conSueldo: false,
  jornal: JORNAL,
  minimo: MINIMO,
  jornada: 800,
  horas: 800,
  horasAnotadas: 800,
  ...cambios,
});

const pago = (datos: recargo.DiaConRecargo) => {
  const precio = recargo.horaParaElRecargo(datos)!;
  return { precio, centavos: recargo.importeConRecargo(precio, datos.horas) };
};

const cajas = (cuantas: number) => labor({ forma: 'destajo', cantidad: cuantas * 100, precio: '2.0000' });

describe('pagar con recargo (PL-ASU §6.7)', () => {
  it('caso 29: jornal de Q130 y 8 h son Q195.00', () => {
    expect(pago(dia())).toEqual({ precio: '16.2500', centavos: 19_500 });
  });

  it('las horas extra del día van con las de su jornada: 10 h son Q243.75', () => {
    expect(pago(dia({ horas: 1000, horasAnotadas: 1000 })).centavos).toBe(24_375);
  });

  it('por hora: la labor de Q20 manda sobre la hora del jornal; 5 h son Q150.00', () => {
    const porHora = labor({ forma: 'hora', parte: 6_250, horas: 500, precio: '20.0000' });
    expect(pago(dia({ labores: [porHora], parte: 6_250, horas: 500, horasAnotadas: 500 }))).toEqual({
      precio: '20.0000',
      centavos: 15_000,
    });
  });

  it('a destajo: lo producido más su mitad (180 cajas a Q2 son Q360 y se pagan Q540)', () => {
    expect(pago(dia({ labores: [cajas(180)], jornal: null }))).toEqual({ precio: '45.0000', centavos: 54_000 });
  });

  it('a destajo con poca producción rige 1.5 veces la hora mínima', () => {
    expect(pago(dia({ labores: [cajas(20)], jornal: null }))).toEqual({ precio: '15.0000', centavos: 18_000 });
  });

  it('a destajo, escribir otras horas no cambia lo producido más su mitad', () => {
    expect(pago(dia({ labores: [cajas(180)], jornal: null, horas: 600 })).centavos).toBe(54_000);
  });

  // Lo que espera en otra revisión ya no llega en `horasAnotadas`: cada hora se valora y se paga una sola vez.
  it('labor peligrosa con 2 h extra en otra revisión: aquí solo la jornada, Q195.00', () => {
    expect(pago(dia())).toEqual({ precio: '16.2500', centavos: 19_500 });
  });

  it('13 h con una esperando: las 12 de aquí al jornal son Q292.50', () => {
    expect(pago(dia({ horas: 1200, horasAnotadas: 1200 }))).toEqual({ precio: '16.2500', centavos: 29_250 });
  });

  it('por hora peligrosa, 10 h a Q20 con 2 en otra revisión: aquí 8 h, Q240.00', () => {
    const porHora = labor({ forma: 'hora', horas: 1000, precio: '20.0000' });
    expect(pago(dia({ labores: [porHora] }))).toEqual({ precio: '20.0000', centavos: 24_000 });
  });

  it('a destajo, las extra van en lo producido: 200 cajas a Q2 en 10 h son Q600.00', () => {
    expect(pago(dia({ labores: [cajas(200)], jornal: null, horas: 1000, horasAnotadas: 1000 })).centavos).toBe(60_000);
  });

  it('lo que se suma al día va encima de la hora (Q130 más un bono de Q20 son Q225.00)', () => {
    const bono = { ...cajas(10), seSumaAlDia: true, parte: 0 };
    expect(pago(dia({ labores: [labor({}), bono] })).centavos).toBe(22_500);
  });

  it('con sueldo manda la hora del sueldo, sin contar lo que ya va en él', () => {
    expect(pago(dia({ conSueldo: true, labores: [cajas(500)] })).centavos).toBe(19_500);
  });

  it('sin precio, cantidad ni jornal falta un dato; sin nada con qué medir no hay precio', () => {
    const sinCantidad = labor({ forma: 'destajo', precio: '2.0000' });
    expect(recargo.faltaUnDatoParaElRecargo(dia({ labores: [sinCantidad] }))).toBe(true);
    expect(recargo.faltaUnDatoParaElRecargo(dia({ jornal: null }))).toBe(true);
    expect(recargo.faltaUnDatoParaElRecargo(dia())).toBe(false);
    expect(recargo.horaParaElRecargo(dia({ labores: [], jornal: null, minimo: null }))).toBeNull();
  });
});
