import { formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Caja } from '../../servicios/cajas.api';

/** Lo que muestra la tarjeta y la ficha de la caja, ya con formato. */
export const detallesDeCaja = (registro: Caja): DetalleDeRegistro[] => [
  { etiqueta: 'Localidad', valor: formatearTexto(registro.localidadNombre) },
  { etiqueta: 'Bodega', valor: formatearTexto(registro.bodegaNombre) },
];
