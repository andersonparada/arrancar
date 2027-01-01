import { exigirExistencia } from '../../dominio/apartado-por-perdida.js';
import {
  capasDelRecorrido,
  cambiosDelRecorrido,
  saldoDelRecorrido,
} from '../../dominio/costeo/cambios-del-recorrido.js';
import {
  diferenciasDeRepartos,
  diferenciasDeSalidas,
  type DiferenciaDeRepartoGuardado,
  type DesglosePorSalida,
  type DiferenciaDeSalida,
} from '../../dominio/costeo/diferencias-de-salidas.js';
import { RecalculoCambiaSalidaDeObra } from '../../dominio/errores-de-activo-fijo.js';
import { arrastresDelRecorrido, type ArrastreEntreTipos } from '../../dominio/costeo/arrastres.js';
import { ExistenciaNegativa } from '../../dominio/costeo/errores.js';
import { esDeObra } from '../../dominio/costeo/destino-de-movimiento.js';
import {
  cambiosPorSalida,
  repartosPorSalidaDelRecorrido,
  repartosVigentes,
} from '../../dominio/costeo/repartos-por-salida.js';
import {
  aMovimientoDeCantidad,
  aMovimientosDeCosto,
  cantidadesCorregidas,
  type MovimientoDelKardex,
} from '../../dominio/costeo/movimientos-del-kardex.js';
import { recalcularConCorrecciones } from '../../dominio/costeo/correcciones-de-peso.js';
import type { CausaDeRecalculo } from '../../dominio/costeo/recalculo.js';
import type { Capa, MetodoDeCosteo, ResultadoDeMovimiento } from '../../dominio/costeo/tipos.js';
import type { AlmacenDelKardex } from '../puertos/almacen-del-kardex.js';
import { fechasQueCambian, type RevisarCambios } from './guardia-de-cierres.js';
import { tramosDelMetodo } from './tramos-del-metodo.js';
import type { RepositorioDeMetodos } from '../puertos/repositorio-de-metodos.js';

export type { DiferenciaDeRepartoGuardado, DiferenciaDeSalida };

export interface PedidoDeRecalculo {
  articuloId: string;
  metodo: MetodoDeCosteo;
  causa: CausaDeRecalculo;
  /** El documento que lo causa: un registro con fecha anterior o una anulación (nulo en un cambio de método). */
  documentoCausaId?: string;
  /** El cambio de método que lo causa (causa `cambio_de_metodo`). */
  metodoDeCosteoId?: string;
  /** Los movimientos que este documento acaba de agregar: su costo se calcula por primera vez. */
  movimientosNuevos: ReadonlySet<string>;
  /** Los que la operación acaba de quitar del artículo (una anulación o un saldo inicial corregido). */
  movimientosQuitados?: readonly MovimientoDelKardex[];
  /** El ajuste que se está aprobando: lo que apartaba ya es su salida. */
  ajustePropio?: string | null;
  /** Rechaza el recálculo si cambiaría lo ya registrado en un mes cerrado (órdenes sobre lo recibido sin factura). */
  revisarCambios?: RevisarCambios;
}

/** Lo que el recálculo cambió de lo ya registrado: el costo de salidas y lo absorbido de los repartos. */
export interface CambiosDelRecalculo {
  diferencias: DiferenciaDeSalida[];
  repartos: DiferenciaDeRepartoGuardado[];
  arrastres: ArrastreEntreTipos[];
  /** El rastro que se guardó; nulo si nada cambió. */
  recalculoId: string | null;
}

interface Calculado {
  resultados: readonly ResultadoDeMovimiento[];
  /** Solo con PEPS: lo que queda de cada entrada. */
  capas: readonly Capa[] | null;
}

const quitadosDelArticulo = ({ movimientosQuitados, articuloId }: PedidoDeRecalculo) =>
  (movimientosQuitados ?? []).filter((m) => m.articuloId === articuloId);

const hayCambiosEn = (cambios: Omit<CambiosDelRecalculo, 'recalculoId'>): boolean =>
  cambios.diferencias.length > 0 || cambios.repartos.length > 0 || cambios.arrastres.length > 0;

/**
 * Vuelve a recorrer el kardex de un artículo (§7.3) con el método de la empresa: calcula el costo de las salidas, lo
 * absorbido de los repartos (rebajas) y los saldos de todos los movimientos vigentes y guarda **solo** lo que cambió,
 * junto con las capas de PEPS y el saldo del artículo. Falla con `existencia_negativa` si en algún punto, en la empresa
 * o en la bodega y el lote, no alcanza.
 *
 * Recorre todo el historial del artículo (no solo desde la posición nueva): así las capas PEPS de cualquier fecha salen
 * del mismo recorrido, sin reconstruirlas aparte, y cada reparto parte del factor 1 de su entrada. Un reparto descuenta
 * además devoluciones sin factura de fechas posteriores, así que el recorrido no basta para dejar quieto un mes
 * cerrado: eso lo cuida `revisarCambios`. En memoria son enteros; en la base solo se escribe lo que cambia.
 */
export class RecalculadorDeArticulo {
  /**
   * Con `metodos` el recorrido respeta la historia del método de la empresa (un cambio autorizado rige desde su
   * fecha); sin él, todo el historial va con el `metodo` del pedido.
   */
  constructor(
    private readonly almacen: AlmacenDelKardex,
    private readonly metodos?: RepositorioDeMetodos,
  ) {}

  async recalcular(pedido: PedidoDeRecalculo): Promise<CambiosDelRecalculo> {
    const { articuloId } = pedido;
    const guardados = await this.almacen.movimientosVigentes(articuloId);
    const historia = this.metodos ? await this.metodos.listar() : [];
    const tramos = tramosDelMetodo(historia, pedido.metodo);
    const { resultados, capas } = await this.nombrandoLoQueFalta(articuloId, async () => {
      await this.revisarExistencia(pedido, guardados);
      return recalcularConCorrecciones(aMovimientosDeCosto(guardados), tramos);
    });
    const diferencias = diferenciasDeSalidas(guardados, resultados, pedido.movimientosNuevos);
    await this.rechazarSiTocaUnaSalidaDeObra(diferencias);
    const cambiados = cambiosDelRecorrido(guardados, resultados);
    const desglose = await this.desgloseDe(articuloId, guardados, resultados);
    const nuevos = pedido.movimientosNuevos;
    const repartos = diferenciasDeRepartos(guardados, resultados, { nuevos, desglose });
    // Un reparto puede cambiar de salidas sin cambiar su total: su fecha también cuenta.
    const fechasDeRepartos = repartos.map((r) => r.fecha);
    await pedido.revisarCambios?.([...fechasQueCambian(guardados, cambiados, nuevos), ...fechasDeRepartos]);
    await this.guardarPorSalida(guardados, desglose);
    await this.almacen.actualizarMovimientos(cambiados);
    if (capas) await this.almacen.reemplazarCapas(articuloId, capasDelRecorrido(guardados, resultados, capas));
    await this.almacen.guardarSaldo(articuloId, saldoDelRecorrido(resultados));
    const arrastres = arrastresDelRecorrido({ guardados, resultados, nuevos, quitados: quitadosDelArticulo(pedido) });
    const cambios = { diferencias, repartos, arrastres };
    return { ...cambios, recalculoId: hayCambiosEn(cambios) ? await this.guardarRastro(pedido, cambios) : null };
  }

  /**
   * El costo de una salida a obra se mandó una sola vez al activo (INV-AF): si el recálculo lo cambiara, el kardex y el
   * activo quedarían descuadrados. Se rechaza todo el registro y se pide anular esa salida primero.
   */
  private async rechazarSiTocaUnaSalidaDeObra(diferencias: readonly DiferenciaDeSalida[]): Promise<void> {
    if (diferencias.length === 0) return;
    const salidas = diferencias.filter((d) => d.delMetodo).map((d) => d.movimientoId);
    const destinos = await this.almacen.destinosDeMovimientos(salidas);
    const deObra = [...new Set(destinos.filter(esDeObra).map((d) => d.documentoId))];
    if (deObra.length === 0) return;
    const visibles = await this.almacen.documentosVisibles(deObra);
    throw new RecalculoCambiaSalidaDeObra(visibles, visibles.length < deObra.length);
  }

  /** Qué parte de cada reparto se llevó cada salida, antes y después del recorrido. */
  private async desgloseDe(
    articuloId: string,
    guardados: readonly MovimientoDelKardex[],
    resultados: readonly ResultadoDeMovimiento[],
  ): Promise<DesglosePorSalida> {
    if (repartosVigentes(guardados).size === 0) return { anteriores: [], actuales: [] };
    const anteriores = await this.almacen.repartosPorSalida(articuloId);
    return { anteriores, actuales: repartosPorSalidaDelRecorrido(guardados, resultados) };
  }

  /** Se escribe solo lo que cambió. */
  private async guardarPorSalida(
    guardados: readonly MovimientoDelKardex[],
    { anteriores, actuales }: DesglosePorSalida,
  ): Promise<void> {
    const vigentes = repartosVigentes(guardados);
    if (vigentes.size === 0) return;
    await this.almacen.guardarRepartosPorSalida(cambiosPorSalida(anteriores, actuales, vigentes));
  }

  /** Ninguna bodega ni lote queda en negativo, tampoco contando con lo apartado por pérdidas por aprobar. */
  private async revisarExistencia(pedido: PedidoDeRecalculo, guardados: readonly MovimientoDelKardex[]): Promise<void> {
    const { articuloId, ajustePropio } = pedido;
    const apartadas = await this.almacen.cantidadesApartadas([articuloId]);
    const deOtros = apartadas.filter((apartada) => apartada.ajusteId !== ajustePropio);
    const anotados = guardados.map(aMovimientoDeCantidad);
    exigirExistencia({ articuloId, movimientos: anotados, apartadas: deOtros });
    // Con una corrección de peso se revisa además cada fecha desde el día del lote, con la cantidad correcta.
    if (!guardados.some((m) => m.deCorreccion)) return;
    const movimientos = cantidadesCorregidas(guardados).map(aMovimientoDeCantidad);
    exigirExistencia({ articuloId, movimientos, apartadas: deOtros });
  }

  /** Si algo no alcanza, el error dice de qué artículo y cuánto. */
  private async nombrandoLoQueFalta(articuloId: string, calcular: () => Promise<Calculado>): Promise<Calculado> {
    try {
      return await calcular();
    } catch (error) {
      if (!(error instanceof ExistenciaNegativa)) throw error;
      const articulo = await this.almacen.articuloParaUnError(articuloId);
      throw error.paraElArticulo(articuloId, articulo ?? undefined);
    }
  }

  private async guardarRastro(
    pedido: PedidoDeRecalculo,
    cambios: Omit<CambiosDelRecalculo, 'recalculoId'>,
  ): Promise<string> {
    const { repartos, arrastres } = cambios;
    const diferencias = cambios.diferencias.filter((d) => d.delMetodo);
    const desdeFecha = [...cambios.diferencias, ...repartos, ...arrastres].map((d) => d.fecha).sort()[0]!;
    const suma = diferencias.reduce((total, d) => total + BigInt(d.diferenciaCentavos), 0n);
    const aResultados = repartos.reduce((total, d) => total + BigInt(d.diferenciaAResultadosCentavos), 0n);
    return this.almacen.agregarRecalculo({
      articuloId: pedido.articuloId,
      desdeFecha,
      documentoCausaId: pedido.documentoCausaId ?? null,
      metodoDeCosteoId: pedido.metodoDeCosteoId ?? null,
      causa: pedido.causa,
      salidasAfectadas: diferencias.length,
      diferenciaDeCosto: suma,
      repartosAfectados: repartos.length,
      diferenciaAResultados: aResultados,
    });
  }
}
