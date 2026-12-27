import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { SaldoInicialConDocumentos } from '../../../dominio/errores-de-notas.js';
import type { MetodoDeCosteo } from '../../../dominio/costeo/tipos.js';
import { aDiezmilesimas } from '../../../dominio/decimales.js';
import type { SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { RecalculadorDeArticulo } from '../../kardex/recalculador-de-articulo.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';

/** Lo que se suma a los candados del renglón: los artículos y bodegas a los que irá lo corregido. */
export interface SeSuma {
  articulos: readonly string[];
  bodegas: readonly string[];
}

const MOTIVO_DEL_DOCUMENTO_VACIO = 'Se quitó su último renglón de saldo inicial.';

/**
 * Quita un renglón de saldo inicial del kardex en tres pasos que quien llama intercala con lo suyo: `desactivar` (el
 * movimiento deja de valer), `recalcular` (el costo de lo que vino después; falla si una existencia queda negativa) y
 * `cerrar` (devuelve la existencia a la bodega y anula el documento si se quedó sin renglones). Todo dentro de la unidad
 * de trabajo de quien llama.
 */
export class RetiradorDeSaldos {
  private readonly recalculador: RecalculadorDeArticulo;

  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {
    this.recalculador = new RecalculadorDeArticulo(dependencias.almacen, dependencias.metodos);
  }

  /**
   * Toma los candados del artículo del renglón y de la bodega de su documento (y de los que se sumen) y lo lee ya con
   * ellos en la mano: así no lo quitan dos a la vez ni se anula el documento mientras otro le agrega un renglón.
   * @throws RecursoNoEncontrado si el renglón no existe, ya no es vigente o su bodega no se ve.
   * @throws SaldoInicialConDocumentos si una devolución, rebaja o costo adicional vigente lo cita (INV-5e).
   * @throws BodegaEnConteo si su bodega se está contando con bloqueo (INV-A8).
   */
  async tomar(movimientoId: string, tambien: Partial<SeSuma> = {}): Promise<SaldoInicialDto> {
    const { saldos, almacen, documentos, conteoEnCurso } = this.dependencias;
    const visto = await saldos.obtener(movimientoId);
    if (!visto) throw new RecursoNoEncontrado('El saldo inicial');
    await conteoEnCurso.exigirLibre(visto.bodegaId);
    await almacen.bloquear([visto.articuloId, ...(tambien.articulos ?? [])]);
    await documentos.bloquearSaldosInicialesDeBodegas([visto.bodegaId, ...(tambien.bodegas ?? [])]);
    const anterior = await saldos.obtener(movimientoId);
    if (!anterior) throw new RecursoNoEncontrado('El saldo inicial');
    const numeros = await this.dependencias.saldosParaNotas.documentosQueCitan(movimientoId);
    if (numeros.length > 0) throw new SaldoInicialConDocumentos(numeros);
    return anterior;
  }

  /** @returns el movimiento que quitó, como estaba. */
  async desactivar(anterior: SaldoInicialDto): Promise<MovimientoDelKardex[]> {
    const movimientos = await this.dependencias.almacen.movimientosDelDocumento(anterior.documentoId);
    await this.dependencias.almacen.desactivarMovimiento(anterior.id);
    return movimientos.filter((movimiento) => movimiento.id === anterior.id);
  }

  /** Vuelve a costear el artículo del renglón con causa `saldo_inicial_corregido`. */
  async recalcular(
    operador: Operador,
    datos: { anterior: SaldoInicialDto; metodo: MetodoDeCosteo; quitados: readonly MovimientoDelKardex[] },
  ): Promise<EventoDominio[]> {
    const { anterior, metodo, quitados } = datos;
    const causa = 'saldo_inicial_corregido';
    const cambios = await this.recalculador.recalcular({
      articuloId: anterior.articuloId,
      metodo,
      causa,
      documentoCausaId: anterior.documentoId,
      movimientosNuevos: new Set(),
      movimientosQuitados: quitados,
    });
    const { documentoId } = anterior;
    const { fecha } = (await this.dependencias.documentos.buscar(documentoId))!;
    const emisor = new EmisorDeCostos(this.dependencias);
    const evento = await emisor.recalculo(operador, { causa, documentoId, fecha, cambios });
    return evento ? [evento] : [];
  }

  async cerrar(operador: Operador, anterior: SaldoInicialDto): Promise<void> {
    const { existencias, almacen } = this.dependencias;
    await existencias.mover([
      {
        bodegaId: anterior.bodegaId,
        articuloId: anterior.articuloId,
        loteId: anterior.loteId,
        cantidad: -aDiezmilesimas(anterior.cantidadBase),
      },
    ]);
    const quedan = await almacen.movimientosDelDocumento(anterior.documentoId);
    if (!quedan.some((movimiento) => movimiento.vigente)) await this.anularDocumentoVacio(operador, anterior);
  }

  /** Un documento sin renglones no tiene sentido: se anula y la auditoría guarda cómo estaba. */
  private async anularDocumentoVacio(operador: Operador, anterior: SaldoInicialDto): Promise<void> {
    const { documentos, consultas, auditoria } = this.dependencias;
    const antes = await consultas.documento(anterior.documentoId);
    const anulacion = { motivo: MOTIVO_DEL_DOCUMENTO_VACIO, usuarioId: operador.usuarioId, ahora: new Date() };
    await documentos.anular(anterior.documentoId, anulacion);
    await auditoria.registrar({
      recurso: 'inventarios.saldos-iniciales',
      registroId: anterior.documentoId,
      accion: 'anular',
      anterior: antes,
      motivo: MOTIVO_DEL_DOCUMENTO_VACIO,
    });
  }
}
