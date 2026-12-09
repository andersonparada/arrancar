import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosDestino, Destino } from '../../servicios/destinos.api';

/** Lo que muestra cada campo de la ventana mientras se edita un destino. */
export interface EdicionDeDestino {
  abierta: boolean;
  id: string | null;
  nombre: string;
  activo: boolean;
}

const DESTINO_NUEVO: Omit<EdicionDeDestino, 'abierta' | 'id'> = {
  nombre: '',
  activo: true,
};

/** La ventana abierta con los datos del destino, o vacía si es nuevo. */
export function edicionDe(destino?: Destino): EdicionDeDestino {
  if (!destino) return { abierta: true, id: null, ...DESTINO_NUEVO };
  return {
    abierta: true,
    id: destino.id,
    nombre: textoDeEdicion(destino.nombre),
    activo: destino.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeDestino = (edicion: EdicionDeDestino): DatosDestino => ({
  nombre: edicion.nombre,
  activo: edicion.activo,
});
