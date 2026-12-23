import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CausaDeSalidaEspecial, DatosDeFel, DatosDeSalidaEspecial } from '../../servicios/documentos.api';
import { fechaDeHoy } from '../compartido/fechas';
import { renglonesSolicitados, renglonNuevo, type EdicionDeRenglon } from './edicion-de-renglones';

/** La factura FEL que la empresa emitió afuera, mientras se escribe. */
export interface EdicionDeFel {
  serieFel: string;
  numeroFel: string;
  autorizacionFel: string;
}

/** La salida especial (retiro del dueño, donación o muestra) mientras se escribe. */
export interface EdicionDeSalidaEspecial extends EdicionDeFel {
  fecha: string;
  bodegaId: string | null;
  causa: CausaDeSalidaEspecial | null;
  soporte: string;
  entregadoA: string;
  observaciones: string;
  renglones: EdicionDeRenglon[];
}

export const felVacia = (): EdicionDeFel => ({ serieFel: '', numeroFel: '', autorizacionFel: '' });

export const salidaEspecialNueva = (hoy: string = fechaDeHoy()): EdicionDeSalidaEspecial => ({
  fecha: hoy,
  bodegaId: null,
  causa: null,
  soporte: '',
  entregadoA: '',
  observaciones: '',
  renglones: [renglonNuevo()],
  ...felVacia(),
});

export const datosDeFel = (edicion: EdicionDeFel): DatosDeFel => ({
  serieFel: textoONulo(edicion.serieFel),
  numeroFel: textoONulo(edicion.numeroFel),
  autorizacionFel: textoONulo(edicion.autorizacionFel),
});

export const datosDeSalidaEspecial = (edicion: EdicionDeSalidaEspecial): DatosDeSalidaEspecial => ({
  fecha: edicion.fecha,
  bodegaId: edicion.bodegaId ?? '',
  causa: edicion.causa ?? ('' as CausaDeSalidaEspecial),
  soporte: edicion.soporte.trim(),
  entregadoA: textoONulo(edicion.entregadoA),
  observaciones: textoONulo(edicion.observaciones),
  ...datosDeFel(edicion),
  renglones: renglonesSolicitados(edicion.renglones, false),
});

/** La factura necesita el número y la autorización juntos: con uno solo, el SAT no la reconoce. */
export function erroresDeFel(edicion: EdicionDeFel): Record<string, string> {
  const errores: Record<string, string> = {};
  const numero = edicion.numeroFel.trim();
  const autorizacion = edicion.autorizacionFel.trim();
  if (numero && !autorizacion)
    errores.autorizacionFel = 'Escriba también la autorización (el código largo de la factura).';
  if (autorizacion && !numero) errores.numeroFel = 'Escriba también el número de la factura.';
  return errores;
}

/** Los campos del encabezado que faltan, con el mensaje que dice qué hacer. */
export function erroresDeSalidaEspecial(edicion: EdicionDeSalidaEspecial): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la salida.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija la bodega de la que sale.';
  if (!edicion.causa) errores.causa = 'Elija si es retiro del dueño, donación o muestra.';
  if (!edicion.soporte.trim())
    errores.soporte = 'Anote el soporte: acta, carta de donación o recibo que respalda la salida.';
  return { ...errores, ...erroresDeFel(edicion) };
}

/** Los mismos textos que manda el servidor al guardar y al anular una venta: no citan la ley (VCJ-4j). */
const AVISO_DE_MUESTRA = 'La muestra se entrega gratis, pero se trata como una donación: también requiere factura.';
const AVISO_DE_DONACION =
  'Algunas donaciones entre familiares pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.';

/**
 * El aviso del IVA según la causa, con las palabras del diseño (§6.6). No decide nada: el servidor calcula si
 * requiere factura y avisa el costo al guardar.
 */
export function avisoDeIvaDeSalidaEspecial(causa: CausaDeSalidaEspecial | null): string | null {
  if (!causa) return null;
  const factura =
    'Emita la factura con base no menor que el costo y anote su número en esta pantalla o después, en la ficha.';
  if (causa === 'muestra') return `${AVISO_DE_MUESTRA} ${factura}`;
  const hecho = `${causa === 'donacion' ? 'La donación' : 'El retiro'} es un hecho generador del IVA (Ley del IVA, art. 3).`;
  const consulta = causa === 'donacion' ? ` ${AVISO_DE_DONACION}` : '';
  return `${hecho} ${factura}${consulta}`;
}

/** Lo que va a pasar al guardar, para confirmarlo. */
export function resumenDeSalidaEspecial(edicion: EdicionDeSalidaEspecial, bodega: string, causa: string): string {
  const n = edicion.renglones.length;
  const articulos = n === 1 ? '1 artículo' : `${n} artículos`;
  const fel = edicion.numeroFel.trim() ? ' con su factura FEL anotada' : ' sin factura FEL todavía';
  return `Saldrán ${articulos} de «${bodega}» con fecha ${formatearFecha(edicion.fecha)} como «${causa}»${fel}. El costo lo calcula el método de costeo. Si el mes sigue abierto, podrá anularla con un motivo.`;
}
