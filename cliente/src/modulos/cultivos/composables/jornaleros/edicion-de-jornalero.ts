import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosJornalero, Jornalero } from '../../servicios/jornaleros.api';

/** Lo que muestra cada campo de la ventana mientras se edita un jornalero. */
export interface EdicionDeJornalero {
  abierta: boolean;
  id: string | null;
  nombre: string;
  dpi: string;
  terceroId: string | null;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string;
  activo: boolean;
}

const JORNALERO_NUEVO: Omit<EdicionDeJornalero, 'abierta' | 'id'> = {
  nombre: '',
  dpi: '',
  terceroId: null,
  afiliadoIgss: false,
  numeroDeAfiliacion: '',
  activo: true,
};

/** La ventana abierta con los datos del jornalero, o vacía si es nuevo. */
export function edicionDe(jornalero?: Jornalero): EdicionDeJornalero {
  if (!jornalero) return { abierta: true, id: null, ...JORNALERO_NUEVO };
  return {
    abierta: true,
    id: jornalero.id,
    nombre: textoDeEdicion(jornalero.nombre),
    dpi: textoDeEdicion(jornalero.dpi),
    terceroId: jornalero.terceroId,
    afiliadoIgss: jornalero.afiliadoIgss,
    numeroDeAfiliacion: textoDeEdicion(jornalero.numeroDeAfiliacion),
    activo: jornalero.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeJornalero = (edicion: EdicionDeJornalero): DatosJornalero => ({
  nombre: edicion.nombre,
  dpi: textoONulo(edicion.dpi),
  terceroId: edicion.terceroId,
  afiliadoIgss: edicion.afiliadoIgss,
  numeroDeAfiliacion: edicion.afiliadoIgss ? textoONulo(edicion.numeroDeAfiliacion) : null,
  activo: edicion.activo,
});
