import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosGrupoDePago, GrupoDePago } from '../../servicios/grupos-de-pago.api';

export const OPCIONES_DE_PERIODICIDAD = {
  mensual: 'Mensual',
  quincenal: 'Quincenal',
  catorcenal: 'Catorcenal (cada 14 días)',
  semanal: 'Semanal',
};

/** Lo que muestra cada campo de la ventana mientras se edita un grupo de pago. */
export interface EdicionDeGrupoDePago {
  abierta: boolean;
  id: string | null;
  codigo: string;
  nombre: string;
  periodicidad: 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
  fechaAncla: string;
  /** Si se elige, el grupo solo admite condiciones de esa localidad. */
  localidadId: string | null;
  activo: boolean;
}

const GRUPO_DE_PAGO_NUEVO: Omit<EdicionDeGrupoDePago, 'abierta' | 'id'> = {
  codigo: '',
  nombre: '',
  periodicidad: 'mensual',
  fechaAncla: '',
  localidadId: null,
  activo: true,
};

/** La ventana abierta con los datos del grupo de pago, o vacía si es nuevo. */
export function edicionDe(grupoDePago?: GrupoDePago): EdicionDeGrupoDePago {
  if (!grupoDePago) return { abierta: true, id: null, ...GRUPO_DE_PAGO_NUEVO };
  return {
    abierta: true,
    id: grupoDePago.id,
    codigo: textoDeEdicion(grupoDePago.codigo),
    nombre: textoDeEdicion(grupoDePago.nombre),
    periodicidad: grupoDePago.periodicidad,
    fechaAncla: textoDeEdicion(grupoDePago.fechaAncla),
    localidadId: grupoDePago.localidadId,
    activo: grupoDePago.activo,
  };
}

/** Lo que se manda al servidor. */
export const datosDeGrupoDePago = (edicion: EdicionDeGrupoDePago): DatosGrupoDePago => ({
  codigo: edicion.codigo,
  nombre: edicion.nombre,
  periodicidad: edicion.periodicidad,
  fechaAncla: edicion.fechaAncla,
  localidadId: edicion.localidadId,
  activo: edicion.activo,
});
