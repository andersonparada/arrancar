import { describe, expect, it } from 'vitest';
import type { DatosCategoria, Categoria } from '../../servicios/categorias.api';
import { ayudaDelTipo, datosDeCategoria, edicionDe, erroresDeCategoria } from './edicion-de-categoria';

const datos: DatosCategoria = {
  nombre: 'Registro de prueba',
  tipoDeInventarioPorOmision: 'mercaderia',
  activo: true,
};
const categoria: Categoria = { id: 'registro-1', ...datos };

describe('ventana de categorías', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeCategoria(edicionDe(categoria))).toEqual(datos);
    expect(edicionDe(categoria).id).toBe(categoria.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('una categoría nueva no propone para qué es: hay que elegirlo', () => {
    expect(edicionDe().tipoDeInventarioPorOmision).toBe('');
    expect(erroresDeCategoria(edicionDe())).toHaveProperty('tipoDeInventarioPorOmision');
    expect(erroresDeCategoria(edicionDe(categoria))).toEqual({});
  });

  it('explica el tipo elegido, o los tres que más se confunden', () => {
    expect(ayudaDelTipo('suministros')).toBe('Lo que usa en el trabajo: abono, medicina, combustible');
    expect(ayudaDelTipo('')).toContain('Mercadería: Lo que compra para vender igual.');
    expect(ayudaDelTipo('repuestos')).toBe('');
  });
});
