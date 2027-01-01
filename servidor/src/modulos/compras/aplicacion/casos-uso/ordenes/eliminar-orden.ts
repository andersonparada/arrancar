import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirRevisionVista,
  ordenBloqueada,
  ordenLeida,
  RECURSO_DE_ORDENES,
  type DependenciasDeOrdenes,
} from './dependencias.js';

export interface PedidoDeBorrado {
  ordenId: string;
  /** La revisión que vio quien elimina. */
  revision: number;
}

export class EliminarOrden {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /** Solo un borrador sin número. @throws OrdenNoEditable u OrdenCambiada. */
  ejecutar(operador: Operador, { ordenId, revision }: PedidoDeBorrado): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      orden.exigirEliminable();
      exigirRevisionVista(orden, revision);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      await repositorio.eliminar(ordenId);
      await auditoria.registrar({ recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'eliminar', anterior });
    });
  }
}
