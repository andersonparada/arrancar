import { formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Rubro } from '../../servicios/rubros.api';

/** Lo que muestra la tarjeta del rubro además de nombre, ya con formato. */
export const detallesDeRubro = (registro: Rubro): DetalleDeRegistro[] => [
  { etiqueta: 'Orden', valor: formatearTexto(registro.orden) },
];
