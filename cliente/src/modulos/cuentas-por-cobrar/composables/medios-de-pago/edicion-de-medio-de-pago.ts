import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosMedioDePago, MedioDePago } from '../../servicios/medios-de-pago.api';

/** Lo que muestra cada campo de la ventana mientras se edita un medio de pago. */
export interface EdicionDeMedioDePago {
  abierta: boolean;
  id: string | null;
  nombre: string;
  /** Un medio de sistema no se inactiva ni cambia si es efectivo: se ve, pero no se cambia. */
  esDeSistema: boolean;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

const MEDIO_DE_PAGO_NUEVO: Omit<EdicionDeMedioDePago, 'abierta' | 'id'> = {
  nombre: '',
  esDeSistema: false,
  esEfectivo: false,
  pideReferencia: false,
  activo: true,
};

/** La ventana abierta con los datos del medio de pago, o vacía si es nuevo. */
export function edicionDe(medioDePago?: MedioDePago): EdicionDeMedioDePago {
  if (!medioDePago) return { abierta: true, id: null, ...MEDIO_DE_PAGO_NUEVO };
  return {
    abierta: true,
    id: medioDePago.id,
    nombre: textoDeEdicion(medioDePago.nombre),
    esDeSistema: medioDePago.claveDeSistema !== null,
    esEfectivo: medioDePago.esEfectivo,
    pideReferencia: medioDePago.pideReferencia,
    activo: medioDePago.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeMedioDePago = (edicion: EdicionDeMedioDePago): DatosMedioDePago => ({
  nombre: edicion.nombre,
  esEfectivo: edicion.esEfectivo,
  pideReferencia: edicion.pideReferencia,
  activo: edicion.activo,
});
