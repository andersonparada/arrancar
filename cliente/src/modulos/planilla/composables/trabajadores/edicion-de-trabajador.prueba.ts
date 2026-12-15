import { describe, expect, it } from 'vitest';
import {
  afiliacionDelAlta,
  cuentaEscrita,
  datosDeTrabajador,
  pideDeclaracionDeMayoria,
  trabajadorNuevo,
} from './edicion-de-trabajador';

describe('edición del trabajador', () => {
  it('sin banco, tipo ni número no hay cuenta', () => {
    expect(cuentaEscrita(trabajadorNuevo())).toBeNull();
  });

  it('con la cuenta escrita se manda recortada', () => {
    const edicion = {
      ...trabajadorNuevo(),
      banco: ' BANRURAL ',
      tipoDeCuenta: 'ahorro' as const,
      numeroDeCuenta: ' 123 ',
    };
    expect(cuentaEscrita(edicion)).toEqual({ banco: 'BANRURAL', tipoDeCuenta: 'ahorro', numeroDeCuenta: '123' });
  });

  it('sin el permiso de cuenta bancaria no se manda la cuenta', () => {
    expect(datosDeTrabajador(trabajadorNuevo(), false)).not.toHaveProperty('cuenta');
    expect(datosDeTrabajador(trabajadorNuevo(), true)).toHaveProperty('cuenta', null);
  });

  it('solo es madre quien es mujer y lo marcó', () => {
    const hombre = { ...trabajadorNuevo(), sexo: 'M' as const, esMadre: true };
    expect(datosDeTrabajador(hombre, false).esMadre).toBe(false);
  });

  it('con IGSS va el número y no el motivo; sin IGSS, al revés', () => {
    const base = { ...trabajadorNuevo(), numeroDeAfiliacion: '99', motivoSinIgss: 'Temporada' };
    expect(afiliacionDelAlta({ ...base, afiliadoIgss: true })).toEqual({
      afiliadoIgss: true,
      numeroDeAfiliacion: '99',
      motivoSinIgss: null,
    });
    expect(afiliacionDelAlta({ ...base, afiliadoIgss: false })).toMatchObject({
      numeroDeAfiliacion: null,
      motivoSinIgss: 'Temporada',
    });
  });

  it('la declaración de mayoría de edad se pide solo sin fecha de nacimiento', () => {
    expect(pideDeclaracionDeMayoria({ fechaDeNacimiento: '' })).toBe(true);
    expect(pideDeclaracionDeMayoria({ fechaDeNacimiento: '2000-05-01' })).toBe(false);
  });
});
