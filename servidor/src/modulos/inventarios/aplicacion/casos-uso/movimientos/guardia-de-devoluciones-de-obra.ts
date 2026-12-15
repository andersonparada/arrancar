import { SalidaDeObraConDevoluciones } from '../../../dominio/errores-de-activo-fijo.js';
import type { ConsultasDeObra } from '../../puertos/consultas-de-obra.js';
import type { GuardiaDeAnulacion } from './anular-documento.js';

/**
 * La guardia de anular una salida a obra: si tiene devoluciones vigentes, se anulan primero; si no, el activo quedaría con
 * un costo negativo sin la salida que lo respalda.
 */
export function sinDevolucionesDeObra(obra: Pick<ConsultasDeObra, 'devolucionesVigentesDe'>): GuardiaDeAnulacion {
  return async (documento) => {
    const devoluciones = await obra.devolucionesVigentesDe(documento.id);
    if (devoluciones.length > 0) throw new SalidaDeObraConDevoluciones(devoluciones);
  };
}

/** Varias guardias, una tras otra. */
export const todasLasGuardias =
  (...guardias: GuardiaDeAnulacion[]): GuardiaDeAnulacion =>
  async (documento) => {
    for (const guardia of guardias) await guardia(documento);
  };
