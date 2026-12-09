import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosProductoSanitario, ProductoSanitario } from '../../servicios/productos-sanitarios.api';
import { detallesDeProductoSanitario } from './detalles-de-producto-sanitario';
import { datosDeProductoSanitario, edicionDe } from './edicion-de-producto-sanitario';

const datos: DatosProductoSanitario = {
  nombre: 'Registro de prueba',
  tipo: 'vacuna',
  principioActivo: 'Registro de prueba',
  diasDeRetiroDeLeche: 7,
  diasDeRetiroDeCarne: 7,
  dosisSugerida: '12.500',
  unidadDeDosis: 'ml',
  articuloId: 'articulo-1',
  activo: true,
};
const productoSanitario: ProductoSanitario = { id: 'registro-1', articuloNombre: 'Ivermectina 1%', ...datos };

beforeEach(() => setActivePinia(createPinia()));

describe('ventana de productos sanitarios', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeProductoSanitario(edicionDe(productoSanitario))).toEqual(datos);
    expect(edicionDe(productoSanitario).id).toBe(productoSanitario.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeProductoSanitario(edicionDe())).toMatchObject({
      principioActivo: null,
      dosisSugerida: null,
      unidadDeDosis: null,
    });
  });

  it('un producto nuevo no está ligado a ningún artículo', () => {
    expect(datosDeProductoSanitario(edicionDe()).articuloId).toBeNull();
  });

  it('la tarjeta dice los retiros en días y «Sin retiro» cuando es 0', () => {
    const detalles = detallesDeProductoSanitario({
      ...productoSanitario,
      diasDeRetiroDeLeche: 0,
      diasDeRetiroDeCarne: 1,
    });
    expect(detalles.find((detalle) => detalle.etiqueta === 'Retiro de leche')?.valor).toBe('Sin retiro');
    expect(detalles.find((detalle) => detalle.etiqueta === 'Retiro de carne')?.valor).toBe('1 día');
    expect(detalles.find((detalle) => detalle.etiqueta === 'Artículo')?.valor).toBe('Ivermectina 1%');
  });
});
