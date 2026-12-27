import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import type { Lote } from '../../../dominio/lote.js';
import { exigirSaldoPara, saldoAl } from '../../../dominio/saldo-diario.js';
import type { LibroDeLoteDto, SolicitudDeMuertes } from '../../dto/movimiento-de-lote.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { exigirFechaDelLote, libroDe, lotesBloqueados, vigentes, yaCapturado } from './libro-del-lote.js';
import { anotarMuertes, renglonesDeMuertes } from './muertes-del-dia.js';

interface Muertes {
  loteId: string;
  solicitud: SolicitudDeMuertes;
}

export class RegistrarMuertes {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Anota las muertes y los descartes del día. Sin causa, hasta el tope del día; con causa, quedan como bajas (los
   * descartes, con causa eutanasia).
   * @throws MortalidadPideCausa si pasan el tope y no se dice la causa.
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia,
   *   SaldoDeLoteInsuficiente, MovimientoInvalido o ClaveDeCapturaReutilizada.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: Muertes): Promise<LibroDeLoteDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const [lote] = await lotesBloqueados(this.dependencias, [loteId]);
      const renglones = renglonesDeMuertes(loteId, solicitud);
      const captura = { clave: solicitud.claveDeCaptura, renglones };
      if (!(await yaCapturado(operador, this.dependencias, captura))) await this.anotar(operador, lote!, solicitud);
      return libroDe(this.dependencias, loteId);
    });
  }

  private async anotar(operador: Operador, lote: Lote, solicitud: SolicitudDeMuertes): Promise<void> {
    const { movimientos } = this.dependencias;
    const { fecha, muertes, descartes } = solicitud;
    await exigirFechaDelLote(operador, this.dependencias, { lote, fecha });
    const libro = vigentes(await movimientos.delLote(lote.id.valor));
    const categoria = solicitud.categoria ?? this.categoriaUnica(libro, fecha);
    exigirSaldoPara(libro, { fecha, categoria, tipo: 'muerte', cabezas: muertes + descartes });
    await anotarMuertes(operador, this.dependencias, { lote, libro, solicitud: { ...solicitud, categoria } });
  }

  private categoriaUnica(libro: ReturnType<typeof vigentes>, fecha: string): string {
    const conCabezas = [...new Set(libro.map((m) => m.categoria))].filter((c) => saldoAl(libro, fecha, c) > 0);
    if (conCabezas.length !== 1) throw new MovimientoInvalido('Diga de qué categoría son.');
    return conCabezas[0]!;
  }
}
