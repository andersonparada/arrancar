import { describe, expect, it } from 'vitest';
import type { DatosRubro, Rubro } from '../../servicios/rubros.api';
import { datosDeRubro, edicionDe } from './edicion-de-rubro';

const datos: DatosRubro = {
  nombre: 'Registro de prueba',
  orden: 7,
  activo: true,
};
const rubro: Rubro = { id: 'registro-1', ...datos };

describe('ventana de rubros', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeRubro(edicionDe(rubro))).toEqual(datos);
    expect(edicionDe(rubro).id).toBe(rubro.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});
