import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Fierro } from '../../servicios/fierros.api';

/** Qué archivos tiene guardados el fierro. */
export function archivosDeFierro({ imagenArchivoId, documentoArchivoId }: Fierro): string {
  if (imagenArchivoId && documentoArchivoId) return 'Imagen y documento';
  if (imagenArchivoId) return 'Solo la imagen';
  return documentoArchivoId ? 'Solo el documento' : 'Sin archivos';
}

/** Lo que muestra la tarjeta del fierro además de nombre, ya con formato. */
export const detallesDeFierro = (registro: Fierro): DetalleDeRegistro[] => [
  { etiqueta: 'Numero de registro', valor: formatearTexto(registro.numeroDeRegistro) },
  { etiqueta: 'Fecha de registro', valor: formatearFecha(registro.fechaDeRegistro) },
  { etiqueta: 'Registrado en', valor: formatearTexto(registro.registradoEn) },
  { etiqueta: 'Titular', valor: formatearTexto(registro.titular) },
  { etiqueta: 'Archivos', valor: archivosDeFierro(registro) },
];
