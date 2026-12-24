import { ErrorApi } from '../../servicios/cliente-http';
import { apiUsuarios } from '../../servicios/usuarios.api';
import type { AltaParaSoporte } from './lo-que-puede-soporte';

/** Solo soporte lo pregunta; para los demás no hay nada que limitar. */
export const traerAltaParaSoporte = (esSoporte: boolean): Promise<AltaParaSoporte | null> =>
  esSoporte ? apiUsuarios.altaDeLaCuenta() : Promise.resolve(null);

/**
 * El alta pudo terminar con la pantalla abierta: si el servidor lo niega por eso, se vuelve a cargar antes de que
 * salga su mensaje.
 */
export const recargandoSiTerminoElAlta =
  (accion: () => Promise<unknown>, recargar: () => unknown) => async (): Promise<unknown> => {
    try {
      return await accion();
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'soporte_solo_recupera_al_propietario') await recargar();
      throw error;
    }
  };
