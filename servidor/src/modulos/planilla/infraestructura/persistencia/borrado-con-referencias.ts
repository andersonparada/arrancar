import { codigoDePostgres } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { BorradoImpedidoPorReferencias } from '../../dominio/errores-de-trabajador.js';

/** El código SQLSTATE de una llave foránea que impide borrar. */
const LLAVE_FORANEA = '23503';

/**
 * Corre un borrado y, si cualquier llave foránea lo impide (sea cual sea), lo informa con un solo error: así el caso de uso no
 * traduce cada restricción con un mensaje propio, que delataría qué hay detrás (y puede haber filas que la seguridad por filas oculta).
 * @throws BorradoImpedidoPorReferencias si una llave foránea impide el borrado. Los demás errores siguen su camino.
 */
export async function borrarSinPerderLaCausa(borrado: () => Promise<unknown>): Promise<void> {
  try {
    await borrado();
  } catch (error) {
    if (codigoDePostgres(error) === LLAVE_FORANEA) throw new BorradoImpedidoPorReferencias();
    throw error;
  }
}
