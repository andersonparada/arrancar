import { describe, expect, it } from 'vitest';
import type { VigenciaDeProvisiones } from '../aplicacion/puertos/puertos-de-provisiones.js';
import { registrabaProvisiones } from './politicas-contables-en-configuracion.js';

describe('registrabaProvisiones (vigencia desde el día 1 del mes siguiente)', () => {
  const cambio = (rigeDesde: string, registrar: boolean): VigenciaDeProvisiones => ({
    variable: 'registrar_provisiones',
    rigeDesde,
    registrar,
    anterior: !registrar,
  });
  const apagadaDesdeEnero = [cambio('2027-01-01', false)];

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
    const cambios = [...apagadaDesdeEnero, cambio('2027-04-01', true)];

    expect(registrabaProvisiones(cambios, '2027-03-31', true)).toBe(false);
    expect(registrabaProvisiones(cambios, '2027-04-01', false)).toBe(true);
  });

  it('un cambio de otra variable (separar no deducibles) no cambia si se registraban las provisiones', () => {
    const otra: VigenciaDeProvisiones = { ...cambio('2026-07-01', true), variable: 'separar_no_deducibles' };

    expect(registrabaProvisiones([otra], '2026-12-15', false)).toBe(false);
  });
});
