import { formatearOpcion } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_TIPO } from './edicion-de-instalacion';
import { textoDeOcupacion } from './ocupacion';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Instalacion } from '../../servicios/instalaciones.api';

/** Lo que muestra la tarjeta de la instalación además de su nombre. */
export const detallesDeInstalacion = (registro: Instalacion): DetalleDeRegistro[] => [
  { etiqueta: 'Finca', valor: registro.localidadNombre },
  { etiqueta: 'Tipo', valor: formatearOpcion(OPCIONES_DE_TIPO, registro.tipo) },
  { etiqueta: 'Ocupación', valor: textoDeOcupacion(registro) },
];
