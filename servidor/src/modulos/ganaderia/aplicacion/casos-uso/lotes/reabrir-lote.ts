import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LoteDto } from '../../dto/lote.dto.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';

export class ReabrirLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Reabre un lote cerrado (queda en la auditoría con cómo estaba).
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws CambioSinEfecto si ya estaba abierto.
   */
  ejecutar(operador: Operador, loteId: string): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lote = await loteExistente(repositorio, loteId);
      const anterior = await consultas.obtener(loteId);
      lote.reabrir();
      await repositorio.guardar(lote);
      await auditoria.registrar({ recurso: 'ganaderia.lotes', registroId: loteId, accion: 'reabrir', anterior });
      return consultas.obtener(loteId);
    });
  }
}
