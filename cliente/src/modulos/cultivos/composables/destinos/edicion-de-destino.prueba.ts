import { describe, expect, it } from 'vitest';
import type { DatosDestino, Destino } from '../../servicios/destinos.api';
import { datosDeDestino, edicionDe } from './edicion-de-destino';

const datos: DatosDestino = {
  nombre: 'Registro de prueba',
  activo: true,
};
const destino: Destino = { id: 'registro-1', ...datos };

describe('ventana de destinos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeDestino(edicionDe(destino))).toEqual(datos);
    expect(edicionDe(destino).id).toBe(destino.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});
