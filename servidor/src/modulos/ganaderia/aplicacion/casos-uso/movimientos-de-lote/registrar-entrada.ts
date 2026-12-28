import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import type { LibroDeLoteDto, SolicitudDeEntrada } from '../../dto/movimiento-de-lote.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import {
  exigirCategoria,
  exigirFechaDelLote,
  exigirNacimientoDeCrias,
  libroDe,
  lotesBloqueados,
  yaCapturado,
} from './libro-del-lote.js';

interface Entrada {
  loteId: string;
  solicitud: SolicitudDeEntrada;
}

export class RegistrarEntradaDeCabezas {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Anota cabezas que entran a mano: inventario inicial, nacimientos, recibidas de un tercero u otra alta.
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia,
   *   MovimientoInvalido o ClaveDeCapturaReutilizada.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: Entrada): Promise<LibroDeLoteDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const [lote] = await lotesBloqueados(this.dependencias, [loteId]);
      const { fecha, categoria, cabezas, claveDeCaptura: clave } = solicitud;
      const renglones = [{ renglon: 1, loteId, fecha, categoria, cabezas }];
      if (!(await yaCapturado(operador, this.dependencias, { clave, renglones })))
        await this.anotar(operador, lote!, solicitud);
      return libroDe(this.dependencias, loteId);
    });
  }

  private async anotar(operador: Operador, lote: Lote, solicitud: SolicitudDeEntrada): Promise<void> {
    await exigirFechaDelLote(operador, this.dependencias, { lote, fecha: solicitud.fecha });
    exigirCategoria(lote, solicitud.categoria);
    exigirNacimientoDeCrias(lote, solicitud);
    const movimiento = MovimientoDeLote.registrar(Identificador.desde(operador.empresaId), {
      ...solicitud,
      detalle: solicitud.detalle?.trim() || null,
      loteId: lote.id.valor,
      localidadId: lote.instantanea().localidadId,
    });
    await this.dependencias.movimientos.agregar([movimiento]);
  }
}
