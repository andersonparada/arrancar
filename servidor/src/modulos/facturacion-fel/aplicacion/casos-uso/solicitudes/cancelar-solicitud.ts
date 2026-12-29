import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { SolicitudEnCurso, SolicitudNoCancelable } from '../../../dominio/solicitud/errores.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import { RECURSO_DE_SOLICITUDES } from './recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: RepositorioDeSolicitudes;
  auditoria: Auditoria;
}

export class CancelarSolicitud {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Solo lo que no ha salido. Cancelar lo ya cancelado no hace nada.
   * @throws SolicitudEnCurso o SolicitudNoCancelable.
   */
  ejecutar(operador: Operador, { solicitudId }: { solicitudId: string }): Promise<void> {
    const { unidadDeTrabajo, solicitudes, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await solicitudes.buscar(solicitudId);
      if (!anterior) throw new RecursoNoEncontrado('La solicitud');
      if (anterior.estado === 'cancelada') return;
      if (!(await solicitudes.cancelarSiPendiente(solicitudId))) {
        const { estado } = (await solicitudes.buscar(solicitudId))!;
        throw ['certificada', 'rechazada'].includes(estado) ? new SolicitudNoCancelable() : new SolicitudEnCurso();
      }
      await auditoria.registrar({
        recurso: RECURSO_DE_SOLICITUDES,
        registroId: solicitudId,
        accion: 'anular',
        anterior,
      });
    });
  }
}
