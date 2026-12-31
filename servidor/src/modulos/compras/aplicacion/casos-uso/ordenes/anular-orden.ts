import type { BandejaDeSalida } from '../../../../core/correo/aplicacion/bandeja-de-salida.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { PedidoConMotivo } from './cerrar-orden.js';
import { ordenBloqueada, ordenLeida, RECURSO_DE_ORDENES, type DependenciasDeEnvio } from './dependencias.js';

type DependenciasDeAnular = DependenciasDeEnvio & { bandeja: Pick<BandejaDeSalida, 'cancelarPendientesDe'> };

export class AnularOrden {
  constructor(private readonly dependencias: DependenciasDeAnular) {}

  /** @throws OrdenNoEditable si ya está cerrada o anulada. */
  ejecutar(operador: Operador, { ordenId, motivo }: PedidoConMotivo): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria, ahora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      const anterior = await ordenLeida(this.dependencias, ordenId);
      orden.anular({ usuarioId: operador.usuarioId, en: ahora(), motivo });
      await repositorio.guardar(orden);
      // Un correo que todavía no salió ya no debe salir.
      const origen = { recurso: RECURSO_DE_ORDENES, registroId: ordenId };
      await this.dependencias.bandeja.cancelarPendientesDe(operador, origen, 'La orden se anuló.');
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
