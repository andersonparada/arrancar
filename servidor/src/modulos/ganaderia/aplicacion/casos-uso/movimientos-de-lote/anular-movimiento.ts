import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AnulacionDeRegistro } from '../../../dominio/anulacion-de-registro.js';
import { MovimientoDeUnDocumento } from '../../../dominio/errores-de-movimientos.js';
import type { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { exigirQueSePuedaQuitar } from '../../../dominio/saldo-diario.js';
import type { SolicitudDeAnulacion } from '../../dto/compra.dto.js';
import type { LibroDeLoteDto } from '../../dto/movimiento-de-lote.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { aDto, libroDe, lotesBloqueados, vigentes } from './libro-del-lote.js';

interface Anulacion {
  movimientoId: string;
  solicitud: SolicitudDeAnulacion;
}

export class AnularMovimientoDeLote {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Anula una entrada, una muerte o un paso de cabezas (sus dos filas) y deja en la auditoría cada fila como estaba.
   * @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve.
   * @throws MovimientoDeUnDocumento si es de una compra, venta, baja o traslado.
   * @throws SaldoDeLoteInsuficiente diciendo qué anular antes.
   * @throws LoteCerrado, PeriodoCerradoEnGanaderia, CambioSinEfecto o MotivoMuyCorto.
   */
  ejecutar(operador: Operador, { movimientoId, solicitud }: Anulacion): Promise<LibroDeLoteDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { loteId, parId } = (await this.movimiento(movimientoId)).instantanea();
      const par = parId === null ? [] : await this.dependencias.movimientos.delPar(parId);
      const lotes = await lotesBloqueados(this.dependencias, [loteId, ...par.map((m) => m.instantanea().loteId)]);
      lotes.forEach((lote) => lote.exigirAbierto());
      // Se vuelven a leer con los lotes ya bloqueados: otra anulación pudo ganar.
      const filas =
        parId === null ? [await this.movimiento(movimientoId)] : await this.dependencias.movimientos.delPar(parId);
      const anulacion = { por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo };
      await this.anular(filas, anulacion);
      return libroDe(this.dependencias, loteId);
    });
  }

  private async movimiento(movimientoId: string): Promise<MovimientoDeLote> {
    const movimiento = await this.dependencias.movimientos.buscar(movimientoId);
    if (!movimiento) throw new RecursoNoEncontrado('La anotación');
    const { compraId, bajaId, trasladoId } = movimiento.instantanea();
    if (compraId !== null || bajaId !== null || trasladoId !== null)
      throw new MovimientoDeUnDocumento('Esas cabezas son de una compra, venta, baja o traslado: anúlelo allí.');
    return movimiento;
  }

  private async anular(filas: MovimientoDeLote[], anulacion: AnulacionDeRegistro): Promise<void> {
    const { movimientos, cierre, auditoria } = this.dependencias;
    await cierre.exigirAbierto(...filas.map((m) => m.instantanea().fecha));
    await this.exigirSaldoSinEllas(filas);
    const anteriores = filas.map(aDto);
    filas.forEach((movimiento) => movimiento.anular(anulacion));
    await movimientos.guardarAnulacion(filas);
    for (const anterior of anteriores)
      await auditoria.registrar({
        recurso: 'ganaderia.lotes',
        registroId: anterior.id,
        accion: 'anular',
        anterior,
        motivo: filas[0]!.instantanea().motivoDeAnulacion,
      });
  }

  private async exigirSaldoSinEllas(filas: MovimientoDeLote[]): Promise<void> {
    const quitadas = new Set(filas.map((m) => m.id.valor));
    for (const loteId of new Set(filas.map((m) => m.instantanea().loteId))) {
      const libro = await this.dependencias.movimientos.delLote(loteId);
      // En un paso dentro del mismo lote se quitan las dos filas a la vez.
      exigirQueSePuedaQuitar(
        vigentes(libro.filter((m) => !quitadas.has(m.id.valor))),
        filas.map((m) => m.instantanea()).filter((m) => m.loteId === loteId),
      );
    }
  }
}
