import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PartidaYaReversada } from '../../../dominio/errores-de-partida.js';
import type { PartidaId } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import type { PartidaDto, PermisosDePartida } from '../../dto/partida.dto.js';
import {
  ContabilizadorDePartida,
  cargarPartidaParaCambiar,
  exigirQueNoSeaDeCierre,
} from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Lo que se pide para anular: por qué y con qué permisos de cuentas de control. */
export interface PedidoDeAnulacion {
  motivo: string;
  permisos: Pick<PermisosDePartida, 'enCuentasDeControl'>;
}

/**
 * Anula una partida contabilizada de un período abierto (`partidas.anular`): conserva su número y su rastro («ANULADA»
 * en el Diario). Con el mes cerrado se reversa en vez de anular. Una partida que ya tiene reversa no se anula.
 */
export class AnularPartida {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDePartidas) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido, PartidaInvalida si falta el motivo, PartidaYaReversada,
   * PartidaAutomaticaNoSeCambiaAMano, CuentaDeControlSinPermiso si mueve una cuenta de control sin el permiso,
   * PeriodoContableCerrado, PeriodoDefinitivo.
   */
  ejecutar(operador: Operador, partidaId: string, pedido: PedidoDeAnulacion): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas, auditoria, periodos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // El candado va antes que la fila de la partida: es el orden de quien contabiliza.
      await this.contabilizador.bloquear();
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      exigirQueNoSeaDeCierre(partida);
      await this.contabilizador.exigirPermisoParaCambiar(partida, pedido.permisos);
      if (await partidas.tieneReversa(Identificador.desde(partidaId) as PartidaId)) throw new PartidaYaReversada();
      const anterior = partidaParaAuditoria(await consultas.obtener(partidaId));
      partida.anular({ usuarioId: operador.usuarioId, motivo: pedido.motivo, ahora: new Date() });
      const periodo = await periodos.bloquearParaEscribir(periodoDeFecha(partida.fecha, partida.mes === 13));
      periodo.exigirAbierto();
      await partidas.guardar(partida);
      await auditoria.registrar({
        recurso: RECURSO_DE_PARTIDAS,
        registroId: partidaId,
        accion: 'anular',
        anterior,
        motivo: pedido.motivo.trim(),
      });
      return consultas.obtener(partidaId);
    });
  }
}
