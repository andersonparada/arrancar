import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/** Lo que se recuerda al pagar un finiquito: una orden que todavía nadie registró no la puede detener el servidor. */
export const AVISO_DE_ORDEN_JUDICIAL =
  'Si recibió una orden judicial después de aprobar, no pague esta planilla, tampoco a las demás personas: ' +
  'anule la aprobación y recalcule.';

/** El mensaje del servidor cuando detiene el pago por un embargo, para dejarlo en la pantalla; en otro error, `null`. */
export const bloqueoPorEmbargo = (error: unknown): string | null =>
  error instanceof ErrorApi && error.codigo === 'finiquito_con_embargo_sin_considerar' ? error.message : null;
