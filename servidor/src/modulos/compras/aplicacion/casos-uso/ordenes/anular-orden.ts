import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { PedidoConMotivo } from './cerrar-orden.js';
import {
  cancelarCorreos,
  exigirRevisionVista,
  ordenBloqueada,
  ordenLeida,
  RECURSO_DE_ORDENES,
  type DependenciasDeCorregir,
  type DependenciasDeEnvio,
} from './dependencias.js';

export class AnularOrden {
  constructor(private readonly dependencias: DependenciasDeEnvio & DependenciasDeCorregir) {}

  /** @throws OrdenNoEditable si ya está cerrada o anulada, o algo ya llegó; OrdenCambiada. */
  ejecutar(operador: Operador, { ordenId, motivo, revision }: PedidoConMotivo): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria, ahora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      exigirRevisionVista(orden, revision);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      const { vigentes, conFacturas } = await repositorio.referenciasDeRecepciones(ordenId);
      orden.anular({ usuarioId: operador.usuarioId, en: ahora(), motivo }, vigentes, conFacturas);
      await repositorio.guardar(orden);
      // Un correo que todavía no salió ya no debe salir.
      await cancelarCorreos(this.dependencias, operador, { ordenId, motivo: 'La orden se anuló.' });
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
