import { describe, expect, it } from 'vitest';
import { registrabaProvisiones } from './politicas-contables-en-configuracion.js';

describe('registrabaProvisiones (vigencia desde el día 1 del mes siguiente)', () => {
  const apagadaDesdeEnero = [{ rigeDesde: '2027-01-01', registrar: false, anterior: true }];

  it('sin cambios guardados vale lo configurado', () => {
    expect(registrabaProvisiones([], '2026-12-15', false)).toBe(false);
  });

  it('antes de la primera vigencia rige el valor que había antes del cambio', () => {
    expect(registrabaProvisiones(apagadaDesdeEnero, '2026-12-31', false)).toBe(true);
  });

  it('desde la fecha de vigencia rige el valor nuevo', () => {
    expect(registrabaProvisiones(apagadaDesdeEnero, '2027-01-01', true)).toBe(false);
  });

  it('con varios cambios rige el último que ya empezó', () => {
    const cambios = [...apagadaDesdeEnero, { rigeDesde: '2027-04-01', registrar: true, anterior: false }];

    expect(registrabaProvisiones(cambios, '2027-03-31', true)).toBe(false);
    expect(registrabaProvisiones(cambios, '2027-04-01', false)).toBe(true);
  });
});
