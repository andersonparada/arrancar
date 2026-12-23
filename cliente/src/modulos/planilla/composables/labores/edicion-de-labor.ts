import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { ActividadDeLabor, DatosDeLabor, DestinoDeLabor, Labor } from '../../servicios/labores.tipos';

export interface EdicionDeLabor {
  /** Nulo al crear. */
  id: string | null;
  nombre: string;
  destinoDelCosto: DestinoDeLabor | null;
  actividad: ActividadDeLabor | null;
  construccionOMejora: boolean;
  peligrosa: boolean;
}

export const edicionDeLaborNueva = (): EdicionDeLabor => ({
  id: null,
  nombre: '',
  destinoDelCosto: null,
  actividad: null,
  construccionOMejora: false,
  peligrosa: false,
});

export const edicionDeLabor = (labor: Labor): EdicionDeLabor => ({
  id: labor.id,
  nombre: textoDeEdicion(labor.nombre),
  destinoDelCosto: labor.destinoDelCosto,
  actividad: labor.actividad,
  construccionOMejora: labor.construccionOMejora,
  peligrosa: labor.peligrosa,
});

export const datosDeLabor = ({ id: _id, nombre, ...resto }: EdicionDeLabor): DatosDeLabor => ({
  ...resto,
  nombre: nombre.trim(),
});
