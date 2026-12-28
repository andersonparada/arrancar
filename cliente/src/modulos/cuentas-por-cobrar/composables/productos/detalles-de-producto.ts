import { formatearMonto, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Producto } from '../../servicios/productos.api';
import { OPCIONES_DE_CLASE_FISCAL, OPCIONES_DE_DESCARGA, OPCIONES_DE_TIPO } from './edicion-de-producto';

const DESCRIPCION_DE_DESCARGA = {
  ...OPCIONES_DE_DESCARGA,
  ninguna: 'No descuenta nada',
};

/** Con el precio pactado, el guardado es el menor sin autorización: sin él, solo se dice que se pacta. */
function precioDe({ precio, precioAlVender }: Producto): string {
  if (!precioAlVender) return formatearMonto(precio);
  return Number(precio) > 0 ? `Se pacta; sin autorización desde ${formatearMonto(precio)}` : 'Se pacta en cada venta';
}

/** Lo de la tarjeta de la lista: lo justo para reconocer el producto sin abrirlo. */
export const detallesDeProducto = (registro: Producto): DetalleDeRegistro[] => [
  { etiqueta: 'Tipo', valor: formatearOpcion(OPCIONES_DE_TIPO, registro.tipo) },
  { etiqueta: 'Precio', valor: precioDe(registro) },
  { etiqueta: 'Código', valor: formatearTexto(registro.codigo) },
  { etiqueta: 'Categoría', valor: formatearTexto(registro.categoriaDeVenta) },
];

/** Todo lo del producto, para su ficha. */
export const detallesCompletosDeProducto = (registro: Producto): DetalleDeRegistro[] => [
  ...detallesDeProducto(registro),
  // Un producto que no sale de la bodega no los muestra; uno que sí, aunque el módulo ya esté apagado.
  ...(registro.articuloId
    ? [
        { etiqueta: 'Artículo de bodega', valor: formatearTexto(registro.articuloNombre) },
        { etiqueta: 'Al vender', valor: formatearOpcion(DESCRIPCION_DE_DESCARGA, registro.descarga) },
      ]
    : []),
  ...(registro.fueraDeBodega ? [{ etiqueta: 'No pasa por bodega', valor: 'Sí' }] : []),
  { etiqueta: 'Clase fiscal', valor: formatearOpcion(OPCIONES_DE_CLASE_FISCAL, registro.claseFiscal) },
  { etiqueta: 'Concepto de ingreso', valor: formatearTexto(registro.conceptoDeIngresoNombre) },
];
