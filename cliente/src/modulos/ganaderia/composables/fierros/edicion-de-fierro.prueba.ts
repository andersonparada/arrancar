import { describe, expect, it } from 'vitest';
import type { DatosFierro, Fierro } from '../../servicios/fierros.api';
import { datosDeFierro, edicionDe } from './edicion-de-fierro';

const datos: DatosFierro = {
  nombre: 'Registro de prueba',
  numeroDeRegistro: 'Registro de prueba',
  fechaDeRegistro: '2026-01-15',
  registradoEn: 'Registro de prueba',
  titular: 'Registro de prueba',
  activo: true,
};
const fierro: Fierro = { id: 'registro-1', ...datos, imagenArchivoId: null, documentoArchivoId: null };

describe('ventana de fierros', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeFierro(edicionDe(fierro))).toEqual(datos);
    expect(edicionDe(fierro).id).toBe(fierro.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeFierro(edicionDe())).toMatchObject({
      numeroDeRegistro: null,
      fechaDeRegistro: null,
      registradoEn: null,
      titular: null,
    });
  });
});
