import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ordenBloqueada, ordenLeida, RECURSO_DE_ORDENES, type DependenciasDeOrdenes } from './dependencias.js';

export class EliminarOrden {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /** Solo un borrador sin número. */
  ejecutar(operador: Operador, ordenId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      orden.exigirEliminable();
      const anterior = await ordenLeida(this.dependencias, ordenId);
      await repositorio.eliminar(ordenId);
      await auditoria.registrar({ recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'eliminar', anterior });
    });
  }
}
