import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConsultaDeDevoluciones, Devolucion } from '../../servicios/tipos-de-saldos';
import { NOMBRES_DE_MEDIOS } from './medios-de-devolucion';

export const DEVOLUCIONES_POR_PAGINA = 50;

export interface FiltrosDeDevoluciones {
  clienteId: string | null;
  estado: 'vigente' | 'anulado' | '';
}

export const consultaDeDevoluciones = (filtros: FiltrosDeDevoluciones, pagina: number): ConsultaDeDevoluciones => ({
  pagina,
  limite: DEVOLUCIONES_POR_PAGINA,
  ...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
  ...(filtros.estado ? { estado: filtros.estado } : {}),
});

/** «DV-1-2026»; con numeración corrida (año 0), «DV-1». */
export const numeroDeDevolucionDeVenta = ({
  numero,
  anioDeNumero,
}: {
  numero: number;
  anioDeNumero: number;
}): string => (anioDeNumero ? `DV-${numero}-${anioDeNumero}` : `DV-${numero}`);

export const tituloDeDevolucion = ({ numero, anioDeNumero }: Pick<Devolucion, 'numero' | 'anioDeNumero'>): string =>
  anioDeNumero ? `Devolución ${numero}-${anioDeNumero}` : `Devolución ${numero}`;

export const detallesDeDevolucion = (devolucion: Devolucion): DetalleDeRegistro[] => [
  { etiqueta: 'Cliente', valor: devolucion.clienteNombre },
  { etiqueta: 'Fecha', valor: formatearFecha(devolucion.fecha) },
  { etiqueta: 'Monto', valor: formatearMonto(devolucion.monto) },
];

function quienLaHizo({ registradaPorNombre, entregadoPor, laHizoElDueno }: Devolucion): DetalleDeRegistro[] {
  return [
    ...(registradaPorNombre ? [{ etiqueta: 'Registró', valor: registradaPorNombre }] : []),
    ...(entregadoPor ? [{ etiqueta: 'Entregó el dinero', valor: entregadoPor }] : []),
    ...(laHizoElDueno ? [{ etiqueta: 'Autorización', valor: 'La hizo el dueño sin otra persona' }] : []),
  ];
}

export function detallesDeLaDevolucion(devolucion: Devolucion): DetalleDeRegistro[] {
  const detalles = [
    ...detallesDeDevolucion(devolucion),
    { etiqueta: 'Estado', valor: devolucion.estado === 'vigente' ? 'Vigente' : 'Anulada' },
    { etiqueta: 'Motivo', valor: devolucion.motivo },
    { etiqueta: 'Cómo se devolvió', valor: NOMBRES_DE_MEDIOS[devolucion.medio] },
    { etiqueta: 'Referencia', valor: devolucion.referencia ?? 'Sin referencia' },
    { etiqueta: 'Recibió', valor: devolucion.recibidoPor ?? 'No se anotó' },
    ...quienLaHizo(devolucion),
    {
      etiqueta: 'En el banco',
      valor: devolucion.movimientoId ? 'Con movimiento en la cuenta' : 'Sin movimiento (entregado aparte)',
    },
  ];
  if (devolucion.motivoDeAnulacion)
    detalles.push({ etiqueta: 'Motivo de anulación', valor: devolucion.motivoDeAnulacion });
  return detalles;
}

export const resumenDeAnularDevolucion = (devolucion: Devolucion): string =>
  `Se anula la ${tituloDeDevolucion(devolucion).toLowerCase()} de ${formatearMonto(devolucion.monto)}: el dinero vuelve ` +
  `a estar a favor de ${devolucion.clienteNombre}.` +
  (devolucion.movimientoId ? ' El cheque o la nota de débito también se anula.' : '');
