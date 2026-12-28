import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LibroDeLoteDto, SolicitudDePaso } from '../../dto/movimiento-de-lote.dto.js';
import { anotarPaso } from './anotar-paso.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { libroDe, lotesBloqueados, yaCapturado } from './libro-del-lote.js';

interface Paso {
  loteId: string;
  solicitud: SolicitudDePaso;
}

export class PasarCabezas {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Pasa cabezas a otro lote de la misma finca, especie y dueño, o a otra categoría del mismo: deja la salida y la
   * entrada unidas, que se anulan juntas. Devuelve el libro del lote de origen.
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia,
   *   SaldoDeLoteInsuficiente, MovimientoInvalido o ClaveDeCapturaReutilizada.
   * @throws PasoAntesDeUnaAplicacion o PasoSinRetiro si la fecha dejaría atrás un retiro de carne o de huevos.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: Paso): Promise<LibroDeLoteDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const [origen, destino] = await lotesBloqueados(this.dependencias, [loteId, solicitud.loteDestinoId]);
      const { fecha, categoria, cabezas, loteDestinoId, claveDeCaptura: clave } = solicitud;
      const categoriaDestino = solicitud.categoriaDestino ?? categoria;
      const renglones = [
        { renglon: 1, loteId, fecha, categoria, cabezas },
        { renglon: 2, loteId: loteDestinoId, fecha, categoria: categoriaDestino, cabezas },
      ];
      if (!(await yaCapturado(operador, this.dependencias, { clave, renglones })))
        await anotarPaso(operador, this.dependencias, {
          ...{ origen: origen!, destino: destino!, fecha, categoria, categoriaDestino, cabezas },
          claveDeCaptura: clave,
        });
      return libroDe(this.dependencias, loteId);
    });
  }
}
