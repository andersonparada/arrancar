import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { exigirSaldoPara } from '../../../dominio/saldo-diario.js';
import type { RetiroDeCarneVigenteDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { LibroDeLoteDto, SolicitudDePaso } from '../../dto/movimiento-de-lote.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import {
  exigirCategoria,
  exigirFechaDelLote,
  libroDe,
  lotesBloqueados,
  vigentes,
  yaCapturado,
} from './libro-del-lote.js';
import { exigirLotesCompatibles } from './lotes-compatibles.js';
import { retiroDelPaso } from './retiro-del-paso.js';

interface Paso {
  loteId: string;
  solicitud: SolicitudDePaso;
}

/** La salida del origen y la entrada del destino, unidas por el mismo `parId`. */
function filasDelPaso(
  operador: Operador,
  { origen, destino }: { origen: Lote; destino: Lote },
  solicitud: SolicitudDePaso & { categoriaDestino: string; retiro: RetiroDeCarneVigenteDto | null },
): MovimientoDeLote[] {
  const { fecha, categoria, categoriaDestino, cabezas, claveDeCaptura, retiro } = solicitud;
  const heredado = { retiroDeCarneHasta: retiro?.retiroDeCarneHasta, retiroProductoId: retiro?.productoId };
  const comun = { fecha, cabezas, claveDeCaptura, parId: randomUUID(), pesoTotalKg: null, detalle: null };
  const filas = [
    { lote: origen, categoria, tipo: 'paso_salida' as const, renglon: 1 },
    { lote: destino, categoria: categoriaDestino, tipo: 'paso_entrada' as const, renglon: 2, ...heredado },
  ];
  return filas.map(({ lote, ...fila }) =>
    MovimientoDeLote.registrar(Identificador.desde(operador.empresaId), {
      ...comun,
      ...fila,
      loteId: lote.id.valor,
      localidadId: lote.instantanea().localidadId,
    }),
  );
}

export class PasarCabezas {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Pasa cabezas a otro lote de la misma finca, especie y dueño, o a otra categoría del mismo: deja la salida y la
   * entrada unidas, que se anulan juntas. Devuelve el libro del lote de origen.
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia,
   *   SaldoDeLoteInsuficiente, MovimientoInvalido o ClaveDeCapturaReutilizada.
   * @throws PasoAntesDeUnaAplicacion o PasoSinRetiro si la fecha dejaría atrás un retiro de carne.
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
        await this.anotar(operador, { origen: origen!, destino: destino! }, { ...solicitud, categoriaDestino });
      return libroDe(this.dependencias, loteId);
    });
  }

  private async anotar(
    operador: Operador,
    { origen, destino }: { origen: Lote; destino: Lote },
    solicitud: SolicitudDePaso & { categoriaDestino: string },
  ): Promise<void> {
    const { fecha, categoria, categoriaDestino, cabezas } = solicitud;
    exigirLotesCompatibles({ origen, destino }, { categoria, categoriaDestino });
    await exigirFechaDelLote(operador, this.dependencias, { lote: origen, fecha });
    await exigirFechaDelLote(operador, this.dependencias, { lote: destino, fecha });
    exigirCategoria(destino, categoriaDestino);
    const libro = vigentes(await this.dependencias.movimientos.delLote(origen.id.valor));
    exigirSaldoPara(libro, { fecha, categoria, cabezas, tipo: 'paso_salida' });
    const retiro = await retiroDelPaso(this.dependencias, { origen, destino, libro }, { fecha, cabezas });
    const filas = filasDelPaso(operador, { origen, destino }, { ...solicitud, retiro });
    await this.dependencias.movimientos.agregar(filas);
  }
}
