import { describe, expect, it } from 'vitest';
import { contratoNuevo } from './edicion-de-contrato';
import { elegirUnidad, opcionesConLaActual, proponerDesdeElArticulo } from './especie-del-formulario';

const catalogo = {
  articulos: [
    { id: 'maiz', codigo: '1', nombre: 'Maíz blanco', unidadBaseId: 'qq' },
    { id: 'frijol', codigo: '2', nombre: 'Frijol', unidadBaseId: 'lb' },
  ],
  unidades: [
    { id: 'qq', nombre: 'Quintal', simbolo: 'qq' },
    { id: 'lb', nombre: 'Libra', simbolo: 'lb' },
  ],
};

const enCantidad = () => ({ ...contratoNuevo(), formaDeRenta: 'especie_cantidad' as const });

describe('producto y unidad de la renta en el formulario del contrato', () => {
  it('el producto elegido propone su nombre y la unidad en que se cuenta', () => {
    const edicion = { ...enCantidad(), articuloId: 'maiz' };

    proponerDesdeElArticulo(edicion, null, catalogo);

    expect(edicion).toMatchObject({ producto: 'Maíz blanco', unidadDeEspecieId: 'qq', unidadDeEspecie: 'Quintal' });
  });

  it('cambiar de producto renueva el nombre propuesto, pero no lo escrito a mano ni la unidad ya puesta', () => {
    const propuesto = { ...enCantidad(), articuloId: 'frijol', producto: 'Maíz blanco', unidadDeEspecie: 'cargas' };
    const escrito = { ...enCantidad(), articuloId: 'frijol', producto: 'maíz criollo' };

    proponerDesdeElArticulo(propuesto, 'maiz', catalogo);
    proponerDesdeElArticulo(escrito, 'maiz', catalogo);

    expect(propuesto).toMatchObject({ producto: 'Frijol', unidadDeEspecie: 'cargas', unidadDeEspecieId: null });
    expect(escrito.producto).toBe('maíz criollo');
  });

  it('en porcentaje no propone unidad', () => {
    const edicion = { ...contratoNuevo(), formaDeRenta: 'especie_porcentaje' as const, articuloId: 'maiz' };

    proponerDesdeElArticulo(edicion, null, catalogo);

    expect(edicion).toMatchObject({ producto: 'Maíz blanco', unidadDeEspecieId: null, unidadDeEspecie: '' });
  });

  it('elegir la unidad escribe su nombre', () => {
    const edicion = { ...enCantidad(), unidadDeEspecieId: 'lb', unidadDeEspecie: 'libras' };

    elegirUnidad(edicion, catalogo.unidades);

    expect(edicion.unidadDeEspecie).toBe('Libra');
  });

  it('ofrece por nombre y conserva el que el contrato ya tiene aunque esté inactivo', () => {
    const opciones = opcionesConLaActual(catalogo.articulos, { id: 'silo', nombre: 'Silo' });

    expect(opciones.map(({ texto }) => texto)).toEqual(['Sin elegir', 'Frijol', 'Maíz blanco', 'Silo (inactivo)']);
  });
});
