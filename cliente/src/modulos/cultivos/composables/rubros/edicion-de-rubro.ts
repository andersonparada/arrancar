import { numeroRequerido, textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosRubro, Rubro } from '../../servicios/rubros.api';

/** Lo que muestra cada campo de la ventana mientras se edita un rubro. */
export interface EdicionDeRubro {
  abierta: boolean;
  id: string | null;
  nombre: string;
  orden: string | number;
  activo: boolean;
}

const RUBRO_NUEVO: Omit<EdicionDeRubro, 'abierta' | 'id'> = {
  nombre: '',
  orden: '',
  activo: true,
};

/** La ventana abierta con los datos del rubro, o vacía si es nuevo. */
export function edicionDe(rubro?: Rubro): EdicionDeRubro {
  if (!rubro) return { abierta: true, id: null, ...RUBRO_NUEVO };
  return {
    abierta: true,
    id: rubro.id,
    nombre: textoDeEdicion(rubro.nombre),
    orden: textoDeEdicion(rubro.orden),
    activo: rubro.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeRubro = (edicion: EdicionDeRubro): DatosRubro => ({
  nombre: edicion.nombre,
  orden: numeroRequerido(edicion.orden),
  activo: edicion.activo,
});
