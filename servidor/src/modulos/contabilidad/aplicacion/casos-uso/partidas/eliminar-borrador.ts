import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cargarPartidaParaCambiar } from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/**
 * Elimina un borrador con sus líneas y su respaldo (`partidas.crear`); lo contabilizado no se borra: se anula o se
 * reversa. La auditoría guarda la partida como estaba.
 */
export class EliminarBorrador {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /** @throws RecursoNoEncontrado, EstadoDePartidaInvalido si ya no es borrador. */
  ejecutar(operador: Operador, partidaId: string): Promise<void> {
    const { unidadDeTrabajo, partidas, consultas, auditoria, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      partida.exigirBorrador('eliminar');
      const anterior = partidaParaAuditoria(await consultas.obtener(partidaId));
      await partidas.eliminar(partida);
      if (partida.respaldoArchivoId) await documentos.eliminar(partida.respaldoArchivoId, RECURSO_DE_PARTIDAS);
      await auditoria.registrar({ recurso: RECURSO_DE_PARTIDAS, registroId: partidaId, accion: 'eliminar', anterior });
    });
  }
}
