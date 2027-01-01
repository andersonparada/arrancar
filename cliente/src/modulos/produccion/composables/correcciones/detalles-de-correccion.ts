import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Correccion } from '../../servicios/correcciones.api';
import { resumenDeLaCorreccion } from './textos-de-correccion';

const quien = (nombre: string | null, id: string, usuarioId: string | undefined): string =>
  id === usuarioId ? `${formatearTexto(nombre)} (usted)` : formatearTexto(nombre);

const dias = (n: number): string => {
  if (n === 0) return 'Hoy';
  return n === 1 ? 'Hace 1 día' : `Hace ${n} días`;
};

function delLote(c: Correccion, usuarioId: string | undefined): DetalleDeRegistro[] {
  const antiguedad = c.diasDesdeElLote === undefined ? '' : ` (${dias(c.diasDesdeElLote).toLowerCase()})`;
  return [
    { etiqueta: 'Anotó el lote', valor: quien(c.loteAnotadoPorNombre, c.loteAnotadoPor, usuarioId) },
    { etiqueta: 'Fecha del lote', valor: `${formatearFecha(c.fechaDelLote)}${antiguedad}` },
    { etiqueta: 'Correcciones anteriores', valor: String(c.correccionesAnteriores) },
  ];
}

function deLaResolucion(c: Correccion): DetalleDeRegistro[] {
  if (c.estado === 'pedida') return [];
  const quienResolvio = c.estado === 'aprobada' ? 'Aprobó' : 'Resolvió';
  return [
    ...(c.resueltaPorNombre ? [{ etiqueta: quienResolvio, valor: c.resueltaPorNombre }] : []),
    ...(c.resueltaEn ? [{ etiqueta: 'El', valor: formatearFechaHora(c.resueltaEn) }] : []),
    ...(c.motivoDeResolucion ? [{ etiqueta: 'Porque', valor: c.motivoDeResolucion, largo: true }] : []),
  ];
}

export function detallesDeCorreccion(c: Correccion, usuarioId: string | undefined): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Qué pasó', valor: c.motivo, largo: true },
    { etiqueta: 'Cómo se comprobó', valor: formatearTexto(c.comprobacion), largo: true },
    { etiqueta: 'La pidió', valor: quien(c.pedidaPorNombre, c.pedidaPor, usuarioId) },
    { etiqueta: 'Pedida el', valor: formatearFechaHora(c.pedidaEn) },
    ...delLote(c, usuarioId),
    ...deLaResolucion(c),
  ];
}

export const detallesEnListaDeCorreccion = (c: Correccion): DetalleDeRegistro[] => [
  { etiqueta: 'Cambio', valor: resumenDeLaCorreccion(c), largo: true },
  { etiqueta: 'La pidió', valor: formatearTexto(c.pedidaPorNombre) },
  { etiqueta: 'Fecha del lote', valor: formatearFecha(c.fechaDelLote) },
];
