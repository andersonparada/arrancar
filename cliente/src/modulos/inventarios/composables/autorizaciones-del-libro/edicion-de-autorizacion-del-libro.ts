import { numeroRequerido, textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosAutorizacionDelLibro, AutorizacionDelLibro } from '../../servicios/autorizaciones-del-libro.api';

/** Lo que muestra cada campo de la ventana mientras se edita una autorización del libro. */
export interface EdicionDeAutorizacionDelLibro {
  abierta: boolean;
  id: string | null;
  numeroDeAutorizacion: string;
  fechaDeAutorizacion: string;
  folioDesde: string | number;
  folioHasta: string | number;
}

const AUTORIZACION_DEL_LIBRO_NUEVO: Omit<EdicionDeAutorizacionDelLibro, 'abierta' | 'id'> = {
  numeroDeAutorizacion: '',
  fechaDeAutorizacion: '',
  folioDesde: '',
  folioHasta: '',
};

/** La ventana abierta con los datos de la autorización del libro, o vacía si es nuevo. */
export function edicionDe(autorizacionDelLibro?: AutorizacionDelLibro): EdicionDeAutorizacionDelLibro {
  if (!autorizacionDelLibro) return { abierta: true, id: null, ...AUTORIZACION_DEL_LIBRO_NUEVO };
  return {
    abierta: true,
    id: autorizacionDelLibro.id,
    numeroDeAutorizacion: textoDeEdicion(autorizacionDelLibro.numeroDeAutorizacion),
    fechaDeAutorizacion: textoDeEdicion(autorizacionDelLibro.fechaDeAutorizacion),
    folioDesde: textoDeEdicion(autorizacionDelLibro.folioDesde),
    folioHasta: textoDeEdicion(autorizacionDelLibro.folioHasta),
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeAutorizacionDelLibro = (edicion: EdicionDeAutorizacionDelLibro): DatosAutorizacionDelLibro => ({
  numeroDeAutorizacion: edicion.numeroDeAutorizacion,
  fechaDeAutorizacion: edicion.fechaDeAutorizacion,
  folioDesde: numeroRequerido(edicion.folioDesde),
  folioHasta: numeroRequerido(edicion.folioHasta),
});
