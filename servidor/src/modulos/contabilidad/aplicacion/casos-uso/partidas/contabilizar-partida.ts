import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AprobacionRequerida, EstadoDePartidaInvalido } from '../../../dominio/errores-de-partida.js';
import type { PartidaDto, PermisosDePartida } from '../../dto/partida.dto.js';
import {
  ContabilizadorDePartida,
  cargarPartidaParaCambiar,
  exigirQueNoSeaDeCierre,
} from './contabilizador-de-partida.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';

/**
 * Contabiliza un borrador (`partidas.contabilizar`): le da su número y afecta saldos. Si la empresa pide aprobación, el
 * borrador pasa antes por «por aprobar»; y una por aprobar solo la hace efectiva quien la aprueba.
 */
export class ContabilizarPartida {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDePartidas) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido, AprobacionRequerida, PartidaDescuadrada,
   * PeriodoContableCerrado, PeriodoDefinitivo, LineaSinAuxiliar, CuentaDeControlSinPermiso y errores de cuenta.
   */
  ejecutar(
    operador: Operador,
    partidaId: string,
    permisos: Pick<PermisosDePartida, 'enCuentasDeControl'>,
  ): Promise<PartidaDto> {
    const { unidadDeTrabajo, consultas, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.contabilizador.bloquear();
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      exigirQueNoSeaDeCierre(partida);
      if (partida.estado === 'por_aprobar') {
        throw new EstadoDePartidaInvalido('contabilizar (la hace efectiva quien la aprueba)', partida.estado);
      }
      if (await configuracion.requiereAprobacion(operador)) throw new AprobacionRequerida();
      await this.contabilizador.contabilizar(partida, permisos);
      return consultas.obtener(partidaId);
    });
  }
}
