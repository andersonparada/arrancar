import { describe, expect, it } from 'vitest';
import type { DatosDeDescuento } from './datos-de-descuento.js';
import { propioDeLaClase } from './datos-de-descuento.soporte.js';
import { DanosEnMenosPlanillas } from './errores-de-constancia.js';
import { AnticipoInvalido } from './errores-de-descuento.js';
import { llevaPlazoMinimo, validarPlazoDelPlan } from './plazo-del-descuento.js';

/* §37.19, 2: la deuda por daños se descuenta en los períodos mínimos del plan, igual que el anticipo. */

const danos = (cambios: Partial<DatosDeDescuento> = {}) =>
  ({
    ...propioDeLaClase('deuda_con_el_patrono'),
    clase: 'deuda_con_el_patrono',
    subtipoDeDeuda: 'danos',
    periodosMinimosDelPlan: 5,
    forma: 'cuota',
    montoTotalCentavos: 80_000,
    cuotaCentavos: 80_000,
    autorizacionEscrita: false,
    ...cambios,
  }) as DatosDeDescuento;

const mensajeDe = (datos: DatosDeDescuento): string => {
  try {
    validarPlazoDelPlan(datos);
    return '';
  } catch (error) {
    return (error as Error).message;
  }
};

describe('el plazo mínimo de la deuda por daños', () => {
  it('rechaza cobrarla de una vez y dice la cuota máxima; acepta la cuota de la quinta parte', () => {
    expect(() => validarPlazoDelPlan(danos())).toThrow(DanosEnMenosPlanillas);
    expect(mensajeDe(danos())).toBe(
      'Una deuda por daños se descuenta en al menos 5 planillas: la cuota puede ser de hasta Q160.00. Para descontarla en menos, la persona debe pedirlo por escrito.',
    );
    expect(() => validarPlazoDelPlan(danos({ cuotaCentavos: 16_000 }))).not.toThrow();
  });

  it('la petición escrita permite la cuota entera y el porcentaje', () => {
    expect(() => validarPlazoDelPlan(danos({ autorizacionEscrita: true }))).not.toThrow();
  });

  it('el porcentaje sin petición se rechaza y pide una cuota fija o marcarla', () => {
    const porcentaje = danos({ forma: 'porcentaje', cuotaCentavos: null });
    expect(mensajeDe(porcentaje)).toContain('elija una cuota fija o marque');
  });

  it('con diez períodos en la empresa la cuota máxima es la décima parte', () => {
    expect(mensajeDe(danos({ periodosMinimosDelPlan: 10, cuotaCentavos: 16_000 }))).toContain('hasta Q80.00');
  });

  it('préstamo y tienda no tienen plazo; el anticipo conserva su error', () => {
    expect(llevaPlazoMinimo({ clase: 'deuda_con_el_patrono', subtipoDeDeuda: 'prestamo' })).toBe(false);
    expect(() => validarPlazoDelPlan(danos({ subtipoDeDeuda: 'tienda_o_comisariato' }))).not.toThrow();
    expect(() => validarPlazoDelPlan(danos({ clase: 'anticipo', subtipoDeDeuda: null }))).toThrow(AnticipoInvalido);
  });
});
