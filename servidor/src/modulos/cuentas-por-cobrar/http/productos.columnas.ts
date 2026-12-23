import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

type Opciones = () => Promise<OpcionDeReferencia[]>;

const CLASES = { gravada: 'Gravada', exenta: 'Exenta' };

const TIPOS = {
  articulo: 'Artículo',
  platillo: 'Platillo',
  servicio: 'Servicio',
  bien_sin_existencia: 'Bien sin existencia',
  combo: 'Combo',
};

type OpcionesDeProductos = Record<'articuloId' | 'conceptoDeIngresoId', Opciones>;

/** Las referencias del Excel de los productos: el artículo, por su código o su nombre, y el concepto de ingreso, por su nombre. */
const referenciasDeProductos = (opciones: OpcionesDeProductos): Record<'articulo' | 'concepto', Columna> => ({
  articulo: {
    clave: 'articuloId',
    titulo: 'Artículo de Inventarios',
    requiereModulo: 'inventarios',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'articuloNombre',
    tambienPorCodigo: true,
    opciones: opciones.articuloId,
  },
  concepto: {
    clave: 'conceptoDeIngresoId',
    titulo: 'Concepto de ingreso',
    requiereModulo: 'libro-de-ventas',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'conceptoDeIngresoNombre',
    opciones: opciones.conceptoDeIngresoId,
  },
});

/**
 * Las columnas del Excel de los productos. Los componentes de un combo no van en el Excel: un combo se arma en pantalla.
 */
export const columnasDeProductos = (opciones: OpcionesDeProductos): Columna[] => {
  const { articulo, concepto } = referenciasDeProductos(opciones);
  return [
    { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
    { clave: 'codigo', titulo: 'Código', requerido: false, tipo: 'texto' },
    {
      clave: 'tipo',
      titulo: 'Tipo',
      requerido: true,
      tipo: 'lista',
      opciones: TIPOS,
      modulosDeOpciones: { articulo: 'inventarios', platillo: 'inventarios' },
    },
    articulo,
    { clave: 'precio', titulo: 'Precio (con IVA si aplica)', requerido: true, tipo: 'decimal' },
    { clave: 'categoriaDeVenta', titulo: 'Categoría de venta', requerido: false, tipo: 'texto' },
    { clave: 'claseFiscal', titulo: 'Clase fiscal', requerido: true, tipo: 'lista', opciones: CLASES },
    concepto,
    { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
  ];
};
