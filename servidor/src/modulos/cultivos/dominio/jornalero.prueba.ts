import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Jornalero, JornaleroInvalido, type DatosDeJornalero } from './jornalero.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDeJornalero> = {}): DatosDeJornalero => ({
  nombre: ' Juan Pérez ',
  dpi: null,
  terceroId: null,
  afiliadoIgss: false,
  numeroDeAfiliacion: null,
  activo: true,
  ...cambios,
});

describe('Jornalero', () => {
  it('recorta el nombre y exige que exista', () => {
    expect(Jornalero.crear(empresaId, datos()).instantanea().nombre).toBe('Juan Pérez');
    expect(() => Jornalero.crear(empresaId, datos({ nombre: ' ' }))).toThrow(JornaleroInvalido);
  });

  it('un afiliado puede tener su número de afiliación', () => {
    const jornalero = Jornalero.crear(empresaId, datos({ afiliadoIgss: true, numeroDeAfiliacion: '1234567' }));

    expect(jornalero.instantanea().numeroDeAfiliacion).toBe('1234567');
  });

  it('sin afiliación no hay número de afiliación', () => {
    expect(() => Jornalero.crear(empresaId, datos({ numeroDeAfiliacion: '1234567' }))).toThrow(JornaleroInvalido);
  });

  it('el número de afiliación lleva solo dígitos', () => {
    const afiliado = datos({ afiliadoIgss: true, numeroDeAfiliacion: '12-34' });

    expect(() => Jornalero.crear(empresaId, afiliado)).toThrow(JornaleroInvalido);
  });

  it('al cambiar sus datos vuelve a revisar las reglas', () => {
    const jornalero = Jornalero.crear(empresaId, datos({ afiliadoIgss: true, numeroDeAfiliacion: '99' }));

    expect(() => jornalero.cambiarDatos(datos({ afiliadoIgss: false, numeroDeAfiliacion: '99' }))).toThrow(
      JornaleroInvalido,
    );
  });
});
