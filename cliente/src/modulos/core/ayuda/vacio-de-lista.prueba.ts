import { describe, expect, it } from 'vitest';
import { AVISO_DE_ALCANCE, propsDeVacio, type VacioDeLista } from './vacio-de-lista';

const VACIO: VacioDeLista = {
  titulo: 'Todavía no hay cosas',
  descripcion: 'Cree la primera.',
  accion: 'Crear la primera',
};

describe('propsDeVacio', () => {
  it('con permiso para crear ofrece el botón y no pide nada a nadie', () => {
    expect(propsDeVacio(VACIO, true)).toEqual({
      titulo: VACIO.titulo,
      descripcion: VACIO.descripcion,
      accion: 'Crear la primera',
    });
  });

  it('sin permiso para crear dice a quién pedirlo y no ofrece el botón', () => {
    const props = propsDeVacio(VACIO, false);
    expect(props.accion).toBeUndefined();
    expect(props.pedirA).toBe('cuenta');
  });

  it('un vacío sin acción nunca lleva botón, aunque pueda crear', () => {
    const props = propsDeVacio({ ...VACIO, accion: '' }, true);
    expect(props.accion).toBeUndefined();
    expect(props.pedirA).toBe('cuenta');
  });

  it('si el usuario no ve todos los registros, avisa que puede haber registros sin asignar', () => {
    expect(propsDeVacio(VACIO, true, true).descripcion).toBe(`${VACIO.descripcion} ${AVISO_DE_ALCANCE}`);
    expect(propsDeVacio(VACIO, true, false).descripcion).toBe(VACIO.descripcion);
  });
});
