import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { AYUDA_DE_CLASE, ayudaDeLaFechaDeInicio, formatearPorcentaje } from './textos-de-descuentos';

beforeEach(() => setActivePinia(createPinia()));

describe('porcentaje con el formato de la empresa', () => {
  it('lleva dos decimales, o cuatro si el valor trae más', () => {
    expect(formatearPorcentaje('12.5')).toBe('12.50 %');
    expect(formatearPorcentaje('12.3456')).toBe('12.3456 %');
  });

  it('la deuda con el patrono habla de la tienda o comisariato de la empresa', () => {
    expect(AYUDA_DE_CLASE.deuda_con_el_patrono).toContain('tienda o comisariato de la empresa');
    expect(AYUDA_DE_CLASE.deuda_con_el_patrono).not.toContain('finca');
  });
});

describe('ayuda de la fecha de inicio', () => {
  const orden = { clase: 'embargo_comun', fechaDeInicio: '2026-03-10', fechaDeNotificacion: '2026-03-01' } as const;

  it('en un embargo notificado antes de su inicio pide confirmarlo', () => {
    expect(ayudaDeLaFechaDeInicio(orden)).toContain('Confirme que el juzgado fijó ese inicio');
  });

  it('sin notificación anterior, o sin ser embargo, da la ayuda de la clase', () => {
    expect(ayudaDeLaFechaDeInicio({ ...orden, fechaDeNotificacion: '2026-03-10' })).toBeUndefined();
    expect(ayudaDeLaFechaDeInicio({ ...orden, fechaDeNotificacion: '' })).toBeUndefined();
    expect(ayudaDeLaFechaDeInicio({ ...orden, continuaAId: 'a1' })).toBeUndefined();
    expect(ayudaDeLaFechaDeInicio({ ...orden, clase: 'anticipo' })).toContain('pago en exceso');
  });
});
