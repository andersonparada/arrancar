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

/** El precio y las dos casillas que cambian cómo se vende. */
const COLUMNAS_DEL_PRECIO: Columna[] = [
  { clave: 'precio', titulo: 'Precio (con IVA si aplica)', requerido: false, tipo: 'decimal' },
  { clave: 'precioAlVender', titulo: 'El precio se pacta en cada venta', requerido: false, tipo: 'siNo' },
  {
    clave: 'fueraDeBodega',
    titulo: 'No pasa por bodega',
    requiereModulo: 'inventarios',
    requerido: false,
    tipo: 'siNo',
  },
];

const COLUMNA_DE_LA_EXENCION: Columna = {
  clave: 'escenarioDeExencion',
  titulo: 'Base legal de la exención (número)',
  requerido: false,
  tipo: 'entero',
  requiereModulo: 'facturacion-fel',
};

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
      textosPorModulo: { platillo: { modulo: 'produccion', texto: 'Se hace aquí (con receta)' } },
    },
    articulo,
    ...COLUMNAS_DEL_PRECIO,
    { clave: 'categoriaDeVenta', titulo: 'Categoría de venta', requerido: false, tipo: 'texto' },
    { clave: 'claseFiscal', titulo: 'Clase fiscal', requerido: true, tipo: 'lista', opciones: CLASES },
    concepto,
    COLUMNA_DE_LA_EXENCION,
    { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
  ];
};
