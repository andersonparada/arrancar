import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Partida } from '../../../dominio/partida.js';
import type { PartidaDto, PermisosDePartida, SolicitudDePartida } from '../../dto/partida.dto.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';
import { PreparadorDePartida } from './preparador-de-partida.js';

/** Lo que pide escribir una partida: quién, qué y con qué permisos. */
export interface PedidoDePartida {
  solicitud: SolicitudDePartida;
  permisos: PermisosDePartida;
}

/**
 * Escribe una partida manual en borrador (`partidas.crear`). Queda sin número y sin afectar saldos hasta que se
 * contabilice. La fecha no es futura y su mes debe estar abierto; el período se crea si todavía no existe.
 */
export class CrearPartida {
  private readonly preparador: PreparadorDePartida;

  constructor(private readonly dependencias: DependenciasDePartidas) {
    this.preparador = new PreparadorDePartida(dependencias);
  }

  /**
   * @throws ContabilidadSinIniciar, PartidaInvalida, FechaFutura, TipoNoPermitidoEnElPeriodo13, LineaSinAuxiliar,
   * CuentaDeControlSinPermiso, PeriodoContableCerrado, PeriodoDefinitivo y errores de cuenta.
   */
  ejecutar(operador: Operador, { solicitud, permisos }: PedidoDePartida): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { datos, contexto } = await this.preparador.preparar(operador, solicitud, permisos);
      const partida = Partida.crearManual(Identificador.desde(operador.empresaId), datos, contexto);
      await this.preparador.exigirPeriodoAbierto(datos.fecha, datos.periodo13);
      await partidas.agregar(partida);
      return consultas.obtener(partida.id.valor);
    });
  }
}
