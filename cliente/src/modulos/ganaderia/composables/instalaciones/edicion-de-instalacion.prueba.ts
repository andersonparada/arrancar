import { describe, expect, it } from 'vitest';
import type { DatosInstalacion, Instalacion } from '../../servicios/instalaciones.api';
import { datosDeInstalacion, edicionDe } from './edicion-de-instalacion';

const datos: DatosInstalacion = {
  localidadId: 'finca-1',
  nombre: 'Registro de prueba',
  tipo: 'galpon',
  capacidad: 7,
  activo: true,
};
const instalacion: Instalacion = { id: 'registro-1', localidadNombre: 'La Vega', cabezas: 0, ...datos };

describe('ventana de instalaciones', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeInstalacion(edicionDe(instalacion))).toEqual(datos);
    expect(edicionDe(instalacion).id).toBe(instalacion.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeInstalacion(edicionDe())).toMatchObject({ capacidad: null });
  });
});
