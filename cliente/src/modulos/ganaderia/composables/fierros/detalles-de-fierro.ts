import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Fierro } from '../../servicios/fierros.api';

/** Lo que muestra la tarjeta del fierro además de nombre, ya con formato. */
export const detallesDeFierro = (registro: Fierro): DetalleDeRegistro[] => [
  { etiqueta: 'Numero de registro', valor: formatearTexto(registro.numeroDeRegistro) },
  { etiqueta: 'Fecha de registro', valor: formatearFecha(registro.fechaDeRegistro) },
  { etiqueta: 'Registrado en', valor: formatearTexto(registro.registradoEn) },
  { etiqueta: 'Titular', valor: formatearTexto(registro.titular) },
];
