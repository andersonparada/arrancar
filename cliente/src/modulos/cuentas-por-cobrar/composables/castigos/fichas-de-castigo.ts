import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Castigo, ConsultaDeCastigos, EstadoDeCastigo, Recuperacion } from '../../servicios/tipos-de-castigos';
import { disponibleParaRecuperar, NOMBRES_DE_CAUSA } from './edicion-de-castigo';

export const CASTIGOS_POR_PAGINA = 50;

export interface FiltrosDeCastigos {
  clienteId: string | null;
  estado: EstadoDeCastigo | '';
}

export const consultaDeCastigos = (filtros: FiltrosDeCastigos, pagina: number): ConsultaDeCastigos => ({
  pagina,
  limite: CASTIGOS_POR_PAGINA,
  ...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
  ...(filtros.estado ? { estado: filtros.estado } : {}),
});

export const tituloDeCastigo = ({ numero }: Pick<Castigo, 'numero'>): string => `Castigo ${numero}`;

export const detallesDeCastigo = (castigo: Castigo): DetalleDeRegistro[] => [
  { etiqueta: 'Cliente', valor: castigo.clienteNombre },
  { etiqueta: 'Documento', valor: castigo.documento },
  { etiqueta: 'Fecha', valor: formatearFecha(castigo.fecha) },
  { etiqueta: 'Castigado', valor: formatearMonto(castigo.monto) },
  { etiqueta: 'Recuperado', valor: formatearMonto(castigo.recuperado) },
];

export function detallesDeLaFicha(castigo: Castigo): DetalleDeRegistro[] {
  const detalles = [
    ...detallesDeCastigo(castigo),
    { etiqueta: 'Causa', valor: NOMBRES_DE_CAUSA[castigo.causa] },
    { etiqueta: 'Motivo', valor: castigo.motivo },
    { etiqueta: 'Respaldo', valor: castigo.respaldo },
  ];
  if (castigo.motivoDeAnulacion) detalles.push({ etiqueta: 'Motivo de anulación', valor: castigo.motivoDeAnulacion });
  return detalles;
}

/** Con recuperaciones vigentes el servidor no anula el castigo: se dice antes qué hacer. */
export const motivoDeNoAnularCastigo = ({ recuperaciones }: Pick<Castigo, 'recuperaciones'>): string | null =>
  recuperaciones.some(({ estado }) => estado === 'vigente')
    ? 'Para anular el castigo, anule primero sus recuperaciones.'
    : null;

export const sePuedeRecuperar = (castigo: Castigo): boolean =>
  castigo.estado === 'vigente' && disponibleParaRecuperar(castigo) > 0;

export const resumenDeAnularCastigo = (castigo: Castigo): string =>
  `Se anula el ${tituloDeCastigo(castigo).toLowerCase()}: ${castigo.documento} de ${castigo.clienteNombre} vuelve a deber ${formatearMonto(castigo.monto)}.`;

export const resumenDeAnularRecuperacion = (castigo: Castigo, recuperacion: Recuperacion): string =>
  `Se anula la recuperación de ${formatearMonto(recuperacion.monto)}: ${castigo.documento} deja de deber ese monto y sigue castigado. Si ya se cobró, anule primero ese cobro.`;
