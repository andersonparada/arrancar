import { definirRecurso, dinero, lista, texto } from '../../src/definicion/indice.js';

/**
 * Producto de Ventas y cobros (§4.2 y §9.4 de `docs/modulos/diseno-ventas-y-caja.md`, §24.2): lo que se vende (artículo,
 * platillo, servicio, bien sin existencia y combo). El artículo de Inventarios, la descarga, el concepto de ingreso y
 * los componentes del combo se agregan a mano sobre lo generado. Las tablas ya existen desde VYC-E1: no se usan las
 * que genera el generador. Se inactiva con auditoría; el precio se audita al cambiarlo. Genere su código con:
 *   npm run generar -- recurso cuentas-por-cobrar/producto
 */
export const recurso = definirRecurso({
  modulo: 'cuentas-por-cobrar',
  entidad: 'Producto',
  plural: 'Productos',
  textos: { singular: 'producto', plural: 'productos' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'completa',
  seccion: 'administracion',
  icono: 'ShoppingBag',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 120 }),
    codigo: texto({ unico: true, largoMaximo: 40, etiqueta: 'Código' }),
    tipo: lista(
      {
        articulo: 'Artículo',
        platillo: 'Platillo',
        servicio: 'Servicio',
        bien_sin_existencia: 'Bien sin existencia',
        combo: 'Combo',
      },
      { requerido: true },
    ),
    precio: dinero({ requerido: true, etiqueta: 'Precio (con IVA si aplica)' }),
    categoriaDeVenta: texto({ largoMaximo: 40, etiqueta: 'Categoría de venta' }),
    claseFiscal: lista({ gravada: 'Gravada', exenta: 'Exenta' }, { requerido: true, etiqueta: 'Clase fiscal' }),
  },
});
