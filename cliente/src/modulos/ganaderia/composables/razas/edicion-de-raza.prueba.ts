import { describe, expect, it } from 'vitest';
import type { DatosRaza, Raza } from '../../servicios/razas.api';
import { datosDeRaza, edicionDe } from './edicion-de-raza';

const datos: DatosRaza = {
  nombre: 'Registro de prueba',
  especie: 'bovino',
  activo: true,
};
const raza: Raza = { id: 'registro-1', ...datos };

describe('ventana de razas', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeRaza(edicionDe(raza))).toEqual(datos);
    expect(edicionDe(raza).id).toBe(raza.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('una raza nueva empieza con la especie que se le indique', () => {
    expect(edicionDe(undefined, 'bubalino').especie).toBe('bubalino');
  });
});
