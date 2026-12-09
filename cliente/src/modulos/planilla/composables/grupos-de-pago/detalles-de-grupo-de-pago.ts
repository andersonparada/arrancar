import { formatearFecha, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_PERIODICIDAD } from './edicion-de-grupo-de-pago';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

/** Lo que muestra la tarjeta del grupo de pago además de codigo, ya con formato. */
export const detallesDeGrupoDePago = (registro: GrupoDePago): DetalleDeRegistro[] => [
  { etiqueta: 'Nombre', valor: formatearTexto(registro.nombre) },
  { etiqueta: 'Cada cuánto se paga', valor: formatearOpcion(OPCIONES_DE_PERIODICIDAD, registro.periodicidad) },
  { etiqueta: 'Fecha ancla (inicio de un período)', valor: formatearFecha(registro.fechaAncla) },
];
