import { formatearFecha, formatearOpcion, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Establecimiento } from '../../servicios/establecimientos.api';
import { nombresDeEspecies } from '../especies';
import { OPCIONES_DE_TENENCIA } from './edicion-de-establecimiento';

const inscripcion = (registro: Establecimiento) =>
  registro.inscritoEnMaga ? `Sí, desde ${formatearFecha(registro.fechaDeInscripcion)}` : 'No';

/** Lo que muestra la tarjeta del establecimiento además de la finca, ya con formato. */
export const detallesDeEstablecimiento = (registro: Establecimiento): DetalleDeRegistro[] => [
  { etiqueta: 'CUE', valor: formatearTexto(registro.cue) },
  { etiqueta: 'Especies', valor: nombresDeEspecies(registro.especies) },
  { etiqueta: 'Tenencia', valor: formatearOpcion(OPCIONES_DE_TENENCIA, registro.tenencia) },
  { etiqueta: 'Titular', valor: formatearTexto(registro.titular) },
  { etiqueta: 'Inscrito en el MAGA', valor: inscripcion(registro) },
  { etiqueta: 'Georreferenciado (SAT)', valor: formatearSiNo(registro.georreferenciadoAnteSat) },
  { etiqueta: 'Observaciones', valor: formatearTexto(registro.observaciones) },
];

/** Las fincas se listan por su nombre. */
export const ordenarPorFinca = (registros: Establecimiento[]): Establecimiento[] =>
  [...registros].sort((a, b) => a.localidadNombre.localeCompare(b.localidadNombre, 'es'));
