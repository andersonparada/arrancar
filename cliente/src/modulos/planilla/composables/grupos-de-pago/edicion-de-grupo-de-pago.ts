import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosGrupoDePago, GrupoDePago } from '../../servicios/grupos-de-pago.api';

export const OPCIONES_DE_PERIODICIDAD = {
  mensual: 'Mensual',
  quincenal: 'Quincenal',
  catorcenal: 'Catorcenal',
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
  activo: boolean;
}

const GRUPO_DE_PAGO_NUEVO: Omit<EdicionDeGrupoDePago, 'abierta' | 'id'> = {
  codigo: '',
  nombre: '',
  periodicidad: 'mensual',
  fechaAncla: '',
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
    activo: grupoDePago.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeGrupoDePago = (edicion: EdicionDeGrupoDePago): DatosGrupoDePago => ({
  codigo: edicion.codigo,
  nombre: edicion.nombre,
  periodicidad: edicion.periodicidad,
  fechaAncla: edicion.fechaAncla,
  activo: edicion.activo,
});
