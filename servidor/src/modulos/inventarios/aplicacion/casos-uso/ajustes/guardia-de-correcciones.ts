import { DocumentoConCorrecciones } from '../../../dominio/errores-de-ajuste.js';
import type { ConsultasDeCorrecciones } from '../../puertos/entorno-de-ajustes.js';
import type { GuardiaDeAnulacion } from '../movimientos/anular-documento.js';

/**
 * La guardia de anular una salida (o el faltante de un ajuste): si un error de registro vigente la corrige, primero se
 * anula esa corrección; si no, quedaría una entrada con el costo de una salida que ya no existe.
 */
export function sinCorrecciones(
  correcciones: Pick<ConsultasDeCorrecciones, 'documentoConCorrecciones'>,
): GuardiaDeAnulacion {
  return async (documento) => {
    if (await correcciones.documentoConCorrecciones(documento.id)) throw new DocumentoConCorrecciones();
  };
}
