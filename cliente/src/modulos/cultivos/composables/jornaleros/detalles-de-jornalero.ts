import { formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Jornalero } from '../../servicios/jornaleros.api';

/** Lo que muestra la tarjeta del jornalero además de nombre, ya con formato. */
export const detallesDeJornalero = (registro: Jornalero): DetalleDeRegistro[] => [
  { etiqueta: 'Dpi', valor: formatearTexto(registro.dpi) },
  { etiqueta: 'Afiliado al IGSS', valor: formatearSiNo(registro.afiliadoIgss) },
  { etiqueta: 'Número de afiliación', valor: formatearTexto(registro.numeroDeAfiliacion) },
];
