import type { PropuestaDeCierre } from '../../servicios/cierres.api';
import { faltaParaCerrar, solicitudDeCierre, type EdicionDeCierre } from './edicion-de-cierre';

/** Lo que la ventana de cerrar sabe para decidir si se puede confirmar. */
export interface EstadoDeLaConfirmacion {
  edicion: EdicionDeCierre;
  propuesta: PropuestaDeCierre | null;
  /** La solicitud (como texto) con que se calculó la propuesta que está en pantalla; nula si no hay. */
  calculadaPara: string | null;
  /** Hay un recálculo esperando su turno o una petición en curso. */
  ocupado: boolean;
}

/** La solicitud escrita ahora, como texto: dos solicitudes iguales dan el mismo texto. */
export const llaveDeLaSolicitud = (edicion: EdicionDeCierre): string => JSON.stringify(solicitudDeCierre(edicion));

/**
 * ¿La propuesta en pantalla es lo que se va a confirmar? Lo que el operador confirma tiene que ser lo que se registra
 * (control interno): solo si no hay un recálculo en camino y se calculó con lo que está escrito ahora.
 */
export const propuestaVigente = (estado: EstadoDeLaConfirmacion): boolean =>
  estado.propuesta !== null && !estado.ocupado && estado.calculadaPara === llaveDeLaSolicitud(estado.edicion);

/** Por qué todavía no se puede cerrar, dicho como se corrige; `null` si se puede. Revisa contra lo escrito ahora. */
export function faltaParaConfirmar(estado: EstadoDeLaConfirmacion): string | null {
  if (estado.propuesta && !propuestaVigente(estado))
    return 'Espere a que termine de calcularse el cierre con sus cambios.';
  return faltaParaCerrar(estado.edicion, estado.propuesta);
}
