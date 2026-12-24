import type { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { SolicitudDeDevolucion } from '../../servicios/tipos-de-saldos';
import type { PeticionDeSegundaPersona, SegundaPersona } from './usar-segunda-persona';

type PeticionDelServidor = Pick<PeticionDeSegundaPersona, 'accion' | 'resumen'> & {
  /** Quien registra es dueño y puede autorizarse con su contraseña. */
  puedeElDueno?: boolean;
  /** Es dueño, pero así no puede solo: por qué. */
  avisoDelDueno?: string;
};

/** Lo que se le pide a la ventana con lo que el servidor dice que se va a autorizar. */
export function peticionDeDevolucion(
  rechazo: ErrorApi,
  solicitud: SolicitudDeDevolucion,
  usuario: string,
): PeticionDeSegundaPersona {
  const { accion, resumen, puedeElDueno, avisoDelDueno } = rechazo.detalles as PeticionDelServidor;
  const detalle = [puedeElDueno ? '' : rechazo.message, avisoDelDueno, resumen].filter(Boolean).join(' ');
  return {
    ...{ accion, monto: null, devolucion: solicitud },
    resumen: 'registrar esta devolución',
    detalle,
    ...(puedeElDueno ? { propia: usuario } : {}),
  };
}

/** Abre la ventana; `null` si se cerró sin autorizar. */
export const pedirAQuienAutoriza =
  (segunda: SegundaPersona, solicitud: SolicitudDeDevolucion, usuario: string) => (rechazo: ErrorApi) =>
    segunda.pedir(peticionDeDevolucion(rechazo, solicitud, usuario));
