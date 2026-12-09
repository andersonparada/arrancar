import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosRaza, Raza } from '../../servicios/razas.api';
import type { Especie } from '../especies';

/** Lo que muestra cada campo de la ventana mientras se edita una raza. */
export interface EdicionDeRaza {
  abierta: boolean;
  id: string | null;
  nombre: string;
  especie: Especie;
  activo: boolean;
}

const RAZA_NUEVO: Omit<EdicionDeRaza, 'abierta' | 'id'> = {
  nombre: '',
  especie: 'bovino',
  activo: true,
};

/** La ventana abierta con los datos de la raza, o vacía si es nueva (con la primera especie habilitada). */
export function edicionDe(raza?: Raza, especieNueva: Especie = RAZA_NUEVO.especie): EdicionDeRaza {
  if (!raza) return { abierta: true, id: null, ...RAZA_NUEVO, especie: especieNueva };
  return {
    abierta: true,
    id: raza.id,
    nombre: textoDeEdicion(raza.nombre),
    especie: raza.especie,
    activo: raza.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeRaza = (edicion: EdicionDeRaza): DatosRaza => ({
  nombre: edicion.nombre,
  especie: edicion.especie,
  activo: edicion.activo,
});
