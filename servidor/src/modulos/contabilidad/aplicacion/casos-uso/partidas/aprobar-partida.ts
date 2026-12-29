import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaDto, PermisosDePartida } from '../../dto/partida.dto.js';
import {
  ContabilizadorDePartida,
  cargarPartidaParaCambiar,
  exigirQueNoSeaDeCierre,
} from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/**
 * Aprueba una partida por aprobar y la contabiliza (`partidas.aprobar`). Quien la envió no la aprueba, salvo con el
 * permiso de aprobar las propias; en ese caso la auditoría deja la excepción (`autorizar`).
 */
export class AprobarPartida {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDePartidas) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido, AprobarLaPropia, PartidaDescuadrada,
   * PeriodoContableCerrado, PeriodoDefinitivo y errores de cuenta.
   */
  ejecutar(
    operador: Operador,
    partidaId: string,
    permisos: Pick<PermisosDePartida, 'aprobarPropias' | 'enCuentasDeControl'>,
  ): Promise<PartidaDto> {
    const { unidadDeTrabajo, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.contabilizador.bloquear();
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      exigirQueNoSeaDeCierre(partida);
      const anterior = partidaParaAuditoria(await consultas.obtener(partidaId));
      const aprobador = { usuarioId: operador.usuarioId, puedeAprobarPropias: permisos.aprobarPropias };
      const esPropia = partida.aprobar(aprobador, new Date());
      await this.contabilizador.contabilizar(partida, permisos);
      if (esPropia) {
        await auditoria.registrar({
          recurso: RECURSO_DE_PARTIDAS,
          registroId: partidaId,
          accion: 'autorizar',
          anterior,
        });
      }
      return consultas.obtener(partidaId);
    });
  }
}
