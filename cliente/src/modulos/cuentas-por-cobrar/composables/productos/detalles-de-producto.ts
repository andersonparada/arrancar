import { formatearMonto, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Producto } from '../../servicios/productos.api';
import { OPCIONES_DE_CLASE_FISCAL } from './edicion-de-producto';
import { nombresDeDescarga, nombresDeTipo, preguntaDeDescarga } from './nombres-de-producto';

/** Con el precio pactado, el guardado es el menor sin autorización: sin él, solo se dice que se pacta. */
function precioDe({ precio, precioAlVender }: Producto): string {
  if (!precioAlVender) return formatearMonto(precio);
  return Number(precio) > 0 ? `Se pacta; sin autorización desde ${formatearMonto(precio)}` : 'Se pacta en cada venta';
}

/** Lo de la tarjeta de la lista: lo justo para reconocer el producto sin abrirlo. */
export const detallesDeProducto = (registro: Producto, conReceta = false): DetalleDeRegistro[] => [
  {
    etiqueta: 'Tipo',
    valor: formatearOpcion(nombresDeTipo(conReceta), registro.tipo),
    // «Se hace aquí (con receta)» no cabe en media tarjeta en un celular.
    ...(conReceta && registro.tipo === 'platillo' ? { largo: true } : {}),
  },
  { etiqueta: 'Precio', valor: precioDe(registro) },
  { etiqueta: 'Código', valor: formatearTexto(registro.codigo) },
  { etiqueta: 'Categoría', valor: formatearTexto(registro.categoriaDeVenta) },
];

function descargaDe({ descarga }: Producto, conReceta: boolean): DetalleDeRegistro {
  const conocidas = conReceta || descarga === 'receta';
  const nombres = { ...nombresDeDescarga(conocidas), ninguna: 'No descuenta nada' };
  return { etiqueta: preguntaDeDescarga(conocidas), valor: formatearOpcion(nombres, descarga) };
}

/** Todo lo del producto, para su ficha. */
export const detallesCompletosDeProducto = (registro: Producto, conReceta = false): DetalleDeRegistro[] => [
  ...detallesDeProducto(registro, conReceta),
  // Un producto que no sale de la bodega no los muestra; uno que sí, aunque el módulo ya esté apagado.
  ...(registro.articuloId
    ? [
        { etiqueta: 'Artículo de bodega', valor: formatearTexto(registro.articuloNombre) },
        descargaDe(registro, conReceta),
      ]
    : []),
  ...(registro.fueraDeBodega ? [{ etiqueta: 'No pasa por bodega', valor: 'Sí' }] : []),
  { etiqueta: 'Clase fiscal', valor: formatearOpcion(OPCIONES_DE_CLASE_FISCAL, registro.claseFiscal) },
  { etiqueta: 'Concepto de ingreso', valor: formatearTexto(registro.conceptoDeIngresoNombre) },
];
