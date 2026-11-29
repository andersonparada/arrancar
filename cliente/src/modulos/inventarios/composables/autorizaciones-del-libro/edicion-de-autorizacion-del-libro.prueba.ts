import { describe, expect, it } from 'vitest';
import type { DatosAutorizacionDelLibro, AutorizacionDelLibro } from '../../servicios/autorizaciones-del-libro.api';
import { datosDeAutorizacionDelLibro, edicionDe } from './edicion-de-autorizacion-del-libro';

const datos: DatosAutorizacionDelLibro = {
  numeroDeAutorizacion: 'Registro de prueba',
  fechaDeAutorizacion: '2026-01-15',
  folioDesde: 7,
  folioHasta: 7,
};
const autorizacionDelLibro: AutorizacionDelLibro = { id: 'registro-1', ...datos };

describe('ventana de autorizaciones del libro', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeAutorizacionDelLibro(edicionDe(autorizacionDelLibro))).toEqual(datos);
    expect(edicionDe(autorizacionDelLibro).id).toBe(autorizacionDelLibro.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});
