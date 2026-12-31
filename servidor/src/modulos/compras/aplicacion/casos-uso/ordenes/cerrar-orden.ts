import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import { ordenBloqueada, ordenLeida, RECURSO_DE_ORDENES, type DependenciasDeEnvio } from './dependencias.js';

export interface PedidoConMotivo {
  ordenId: string;
  motivo: string;
}

export class CerrarOrden {
  constructor(private readonly dependencias: DependenciasDeEnvio) {}

  /** Lo pendiente ya no se espera. @throws OrdenNoEditable si no está vigente. */
  ejecutar(operador: Operador, { ordenId, motivo }: PedidoConMotivo): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria, ahora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      orden.cerrar({ usuarioId: operador.usuarioId, en: ahora(), motivo });
      await repositorio.cerrarLineas({ ordenId, motivo: orden.instantanea().cierre!.motivo });
      await repositorio.guardar(orden);
      await auditoria.registrar({
        recurso: RECURSO_DE_ORDENES,
        registroId: ordenId,
        accion: 'cerrar',
        anterior,
        motivo,
      });
      return ordenLeida(this.dependencias, ordenId);
    });
  }
}
