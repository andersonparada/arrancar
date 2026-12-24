import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { reglaDeLaSolicitud, type ReglaDeAccion } from '../../../dominio/acciones-autorizables.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import type { PreparadorDeDevoluciones } from '../devoluciones/preparador-de-devolucion.js';

const DE_DEVOLVER = ['devolver_saldo_directo', 'devolver_con_aprobacion'];

interface LoQueSeAutoriza {
  regla: ReglaDeAccion;
  /** `null`: la huella la calcula o la trae la solicitud, como en las demás acciones. */
  hash: string | null;
  monto: string | null;
}

/**
 * En una devolución no vale lo que mande el navegador: el servidor revisa la devolución y de ahí salen la huella, el
 * monto, los permisos que debe tener quien autoriza y quiénes no pueden.
 * @throws OperacionDeAutorizacionIncompleta si falta la devolución o esa no es la acción que pide.
 */
export async function conLaDevolucion(
  preparador: PreparadorDeDevoluciones,
  operador: Operador,
  solicitud: SolicitudDeAutorizacion,
): Promise<LoQueSeAutoriza> {
  const regla = reglaDeLaSolicitud(solicitud);
  if (!DE_DEVOLVER.includes(solicitud.accion)) return { regla, hash: null, monto: solicitud.monto };
  if (!solicitud.devolucion) throw new OperacionDeAutorizacionIncompleta();
  const control = await preparador.preparar(operador, solicitud.devolucion);
  if (control.accion !== solicitud.accion) throw new OperacionDeAutorizacionIncompleta();
  const { exigencias, vetados, hash, montoCentavos } = control;
  return { regla: { ...regla, exigencias, vetados }, hash, monto: deCentavos(montoCentavos) };
}
