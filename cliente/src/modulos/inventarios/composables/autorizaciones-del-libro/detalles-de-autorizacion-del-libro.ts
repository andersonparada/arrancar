import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { AutorizacionDelLibro } from '../../servicios/autorizaciones-del-libro.api';

/** Lo que muestra la tarjeta de la autorización del libro además de número de autorización, ya con formato. */
export const detallesDeAutorizacionDelLibro = (registro: AutorizacionDelLibro): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha de autorización', valor: formatearFecha(registro.fechaDeAutorizacion) },
  { etiqueta: 'Folio inicial', valor: formatearTexto(registro.folioDesde) },
  { etiqueta: 'Folio final', valor: formatearTexto(registro.folioHasta) },
];
