import { numeroONulo, textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosInstalacion, Instalacion } from '../../servicios/instalaciones.api';

export const OPCIONES_DE_TIPO = {
  galpon: 'Galpón',
  corral: 'Corral',
  maternidad: 'Maternidad',
  precebo: 'Precebo',
  aprisco: 'Aprisco',
  caballeriza: 'Caballeriza',
  establo: 'Establo',
  otro: 'Otro',
};

/** Lo que muestra cada campo de la ventana mientras se edita una instalación. */
export interface EdicionDeInstalacion {
  abierta: boolean;
  id: string | null;
  localidadId: string | null;
  nombre: string;
  tipo: 'galpon' | 'corral' | 'maternidad' | 'precebo' | 'aprisco' | 'caballeriza' | 'establo' | 'otro';
  capacidad: string | number;
  activo: boolean;
}

const INSTALACION_NUEVA: Omit<EdicionDeInstalacion, 'abierta' | 'id'> = {
  localidadId: null,
  nombre: '',
  tipo: 'corral',
  capacidad: '',
  activo: true,
};

/** La ventana abierta con los datos de la instalación, o vacía si es nueva. */
export function edicionDe(instalacion?: Instalacion): EdicionDeInstalacion {
  if (!instalacion) return { abierta: true, id: null, ...INSTALACION_NUEVA };
  return {
    abierta: true,
    id: instalacion.id,
    localidadId: instalacion.localidadId,
    nombre: textoDeEdicion(instalacion.nombre),
    tipo: instalacion.tipo,
    capacidad: textoDeEdicion(instalacion.capacidad),
    activo: instalacion.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeInstalacion = (edicion: EdicionDeInstalacion): DatosInstalacion => ({
  localidadId: edicion.localidadId ?? '',
  nombre: edicion.nombre,
  tipo: edicion.tipo,
  capacidad: numeroONulo(edicion.capacidad),
  activo: edicion.activo,
});
