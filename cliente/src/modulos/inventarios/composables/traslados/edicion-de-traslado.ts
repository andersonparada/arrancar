import { textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DatosDeRecepcionDeTraslado, DatosDeTraslado, DestinoDeTraslado } from '../../servicios/traslados.api';
import { fechaDeHoy } from '../compartido/fechas';
import { renglonesSolicitados, renglonNuevo, type EdicionDeRenglon } from '../documentos/edicion-de-renglones';

/** El traslado mientras se escribe; `bodegaId` es la bodega de origen (así los renglones proponen sus lotes). */
export interface EdicionDeTraslado {
  fecha: string;
  bodegaId: string | null;
  bodegaDeDestinoId: string | null;
  entregadoA: string;
  observaciones: string;
  renglones: EdicionDeRenglon[];
}

/** La ventana de recibir un traslado en tránsito. */
export interface EdicionDeRecepcion {
  abierta: boolean;
  fecha: string;
  observaciones: string;
}

export const trasladoNuevo = (hoy: string = fechaDeHoy()): EdicionDeTraslado => ({
  fecha: hoy,
  bodegaId: null,
  bodegaDeDestinoId: null,
  entregadoA: '',
  observaciones: '',
  renglones: [renglonNuevo()],
});

export const recepcionNueva = (hoy: string = fechaDeHoy()): EdicionDeRecepcion => ({
  abierta: false,
  fecha: hoy,
  observaciones: '',
});

/** Lo que se manda; lo no elegido viaja vacío y el servidor dice qué falta. */
export const datosDeTraslado = (edicion: EdicionDeTraslado): DatosDeTraslado => ({
  fecha: edicion.fecha,
  bodegaDeOrigenId: edicion.bodegaId ?? '',
  bodegaDeDestinoId: edicion.bodegaDeDestinoId ?? '',
  entregadoA: textoONulo(edicion.entregadoA),
  observaciones: textoONulo(edicion.observaciones),
  renglones: renglonesSolicitados(edicion.renglones, false),
});

export const datosDeRecepcion = (edicion: EdicionDeRecepcion): DatosDeRecepcionDeTraslado => ({
  fecha: textoONulo(edicion.fecha),
  observaciones: textoONulo(edicion.observaciones),
});

/** Los campos del encabezado que faltan, con el mensaje que dice qué hacer. */
export function erroresDeTraslado(edicion: EdicionDeTraslado): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha del traslado.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija la bodega de la que sale la mercadería.';
  if (!edicion.bodegaDeDestinoId) errores.bodegaDeDestinoId = 'Elija la bodega a la que va.';
  else if (edicion.bodegaDeDestinoId === edicion.bodegaId) {
    errores.bodegaDeDestinoId = 'El destino debe ser otra bodega: elija una distinta de la de origen.';
  }
  return errores;
}

/** Los destinos por nombre, sin la bodega de origen (no se traslada a sí misma). */
export function opcionesDeDestino(destinos: DestinoDeTraslado[], origenId: string | null): OpcionDeRegistro[] {
  const opciones = destinos
    .filter((destino) => destino.id !== origenId)
    .map((destino) => ({ valor: destino.id as string | null, texto: destino.nombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'Elija la bodega de destino' }, ...opciones];
}

/** Si al cambiar el origen el destino elegido sería el mismo, se quita para que no viaje un error. */
export const destinoVigente = (destinoId: string | null, origenId: string | null): string | null =>
  destinoId && destinoId !== origenId ? destinoId : null;

const articulos = (n: number) => (n === 1 ? '1 artículo' : `${n} artículos`);

/**
 * Lo que va a pasar al guardar, para confirmarlo. El cliente no sabe si la empresa lleva el tránsito: se explican
 * los dos caminos y la ficha muestra en cuál quedó. El traslado nunca cambia el costo ni el valor del inventario.
 */
export function resumenDeTraslado(edicion: EdicionDeTraslado, origen: string, destino: string): string {
  const cuantos = articulos(edicion.renglones.length);
  return (
    `Se trasladarán ${cuantos} de «${origen}» a «${destino}» con fecha ${formatearFecha(edicion.fecha)}. ` +
    'Si la empresa registra el tránsito, el traslado queda «en tránsito» hasta que la bodega de destino lo reciba; ' +
    'si no, la mercadería entra al destino de inmediato. El costo y el valor del inventario no cambian. ' +
    'Podrá anularlo con un motivo si el mes sigue abierto.'
  );
}

/** La fecha de recepción es obligatoria. */
export const erroresDeRecepcion = (edicion: EdicionDeRecepcion): Record<string, string> =>
  edicion.fecha ? {} : { fecha: 'Escriba la fecha en que llegó la mercadería.' };

/** Lo que va a pasar al recibir: la mercadería entra completa al destino. */
export function resumenDeRecepcion({ numero, destino }: { numero: number; destino: string }, fecha: string): string {
  const cuando = fecha ? ` con fecha ${formatearFecha(fecha)}` : '';
  return (
    `El traslado n.º ${numero} entrará completo a «${destino}»${cuando}. No se recibe «una parte»: ` +
    'si llegó menos de lo enviado, reciba todo y registre lo que faltó como un ajuste de inventario.'
  );
}
