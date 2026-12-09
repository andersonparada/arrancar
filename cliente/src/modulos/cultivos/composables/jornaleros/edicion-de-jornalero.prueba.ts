import { describe, expect, it } from 'vitest';
import type { DatosJornalero, Jornalero } from '../../servicios/jornaleros.api';
import { datosDeJornalero, edicionDe } from './edicion-de-jornalero';

const datos: DatosJornalero = {
  nombre: 'Registro de prueba',
  dpi: '1234567890101',
  terceroId: null,
  afiliadoIgss: true,
  numeroDeAfiliacion: 'Registro de prueba',
  activo: true,
};
const jornalero: Jornalero = { id: 'registro-1', ...datos };

describe('ventana de jornaleros', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeJornalero(edicionDe(jornalero))).toEqual(datos);
    expect(edicionDe(jornalero).id).toBe(jornalero.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeJornalero(edicionDe())).toMatchObject({ dpi: null, numeroDeAfiliacion: null });
  });
});

describe('afiliación al IGSS', () => {
  it('sin afiliación no manda el número que haya quedado escrito', () => {
    const datos = datosDeJornalero({ ...edicionDe(), nombre: 'Pedro', afiliadoIgss: false, numeroDeAfiliacion: '123' });
    expect(datos.numeroDeAfiliacion).toBeNull();
  });

  it('con afiliación manda el número', () => {
    const datos = datosDeJornalero({ ...edicionDe(), nombre: 'Pedro', afiliadoIgss: true, numeroDeAfiliacion: '123' });
    expect(datos.numeroDeAfiliacion).toBe('123');
  });
});
