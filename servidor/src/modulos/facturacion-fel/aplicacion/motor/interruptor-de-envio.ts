import { CLAVE_DEL_SIMULADOR } from '../../dominio/conexion.js';

export interface EntornoDelEnvio {
  esProduccion: boolean;
  /** `FEL_ENVIO_HABILITADO`, apagado por omisión. */
  habilitado: boolean;
}

/**
 * Fuera de producción solo corre el simulador, y en producción nada sale sin que la instalación lo encienda: así una
 * copia restaurada o de ensayo no factura (H1).
 */
export function certificadoresBloqueados(claves: Iterable<string>, entorno: EntornoDelEnvio): string[] {
  if (entorno.esProduccion && entorno.habilitado) return [];
  return [...claves].filter((clave) => clave !== CLAVE_DEL_SIMULADOR);
}
