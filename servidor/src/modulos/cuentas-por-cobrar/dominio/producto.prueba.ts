import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Producto, ProductoConVentas, type DatosDeProducto } from './producto.js';

const platillo: DatosDeProducto = {
  nombre: 'Licuado',
  codigo: null,
  tipo: 'platillo',
  articuloId: 'a',
  descarga: 'existencia',
  precio: '15.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
};

const cambiarConVentas = (hechoAlMomento: boolean) => () => {
  const producto = Producto.crear(Identificador.nuevo(), platillo);
  producto.cambiarDatos({ ...platillo, descarga: 'receta' }, { conVentas: true, hechoAlMomento });
};

describe('cambiar la descarga de un platillo que ya tiene ventas', () => {
  it('pasa a sacar los ingredientes solo si su artículo se hace al momento', () => {
    expect(cambiarConVentas(true)).not.toThrow();
    expect(cambiarConVentas(false)).toThrow(ProductoConVentas);
  });
});
