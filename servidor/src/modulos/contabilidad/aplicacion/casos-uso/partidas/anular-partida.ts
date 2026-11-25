import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PartidaYaReversada } from '../../../dominio/errores-de-partida.js';
import type { PartidaId } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import type { PartidaDto } from '../../dto/partida.dto.js';
import { cargarPartidaParaCambiar } from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/**
 * Anula una partida contabilizada de un período abierto (`partidas.anular`): conserva su número y su rastro («ANULADA»
 * en el Diario). Con el mes cerrado se reversa en vez de anular. Una partida que ya tiene reversa no se anula.
 */
export class AnularPartida {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /**
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido, PartidaInvalida si falta el motivo, PartidaYaReversada,
   * PeriodoContableCerrado, PeriodoDefinitivo.
   */
  ejecutar(operador: Operador, partidaId: string, motivo: string): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas, auditoria, periodos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      if (await partidas.tieneReversa(Identificador.desde(partidaId) as PartidaId)) throw new PartidaYaReversada();
      const anterior = await consultas.obtener(partidaId);
      partida.anular({ usuarioId: operador.usuarioId, motivo, ahora: new Date() });
      const periodo = await periodos.bloquearParaEscribir(periodoDeFecha(partida.fecha, partida.mes === 13));
      periodo.exigirAbierto();
      await partidas.guardar(partida);
      await auditoria.registrar({
        recurso: RECURSO_DE_PARTIDAS,
        registroId: partidaId,
        accion: 'anular',
        anterior,
        motivo: motivo.trim(),
      });
      return consultas.obtener(partidaId);
    });
  }
}
