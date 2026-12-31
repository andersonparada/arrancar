import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { PedidoConMotivo } from './cerrar-orden.js';
import { ordenBloqueada, ordenLeida, RECURSO_DE_ORDENES, type DependenciasDeEnvio } from './dependencias.js';

export class AnularOrden {
  constructor(private readonly dependencias: DependenciasDeEnvio) {}

  /** @throws OrdenNoEditable si ya está cerrada o anulada. */
  ejecutar(operador: Operador, { ordenId, motivo }: PedidoConMotivo): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria, ahora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      orden.anular({ usuarioId: operador.usuarioId, en: ahora(), motivo });
      await repositorio.guardar(orden);
      await auditoria.registrar({
        recurso: RECURSO_DE_ORDENES,
        registroId: ordenId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return ordenLeida(this.dependencias, ordenId);
    });
  }
}
