import type { ArticuloDeUnError } from '../../dominio/costeo/errores.js';
import type { CantidadApartada } from '../../dominio/apartado-por-perdida.js';
import type {
  CambioDeMovimiento,
  CapaDelRecorrido,
  ConsumoDelRecorrido,
  SaldoDelArticulo,
} from '../../dominio/costeo/cambios-del-recorrido.js';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import type { DestinoDeMovimiento } from '../../dominio/costeo/destino-de-movimiento.js';
import type { CambiosPorSalida, RepartoPorSalida } from '../../dominio/costeo/repartos-por-salida.js';
import type { CausaDeRecalculo } from '../../dominio/costeo/recalculo.js';
import type { TipoDeMovimientoGuardado } from '../../dominio/movimiento.js';
import type { LineaRebajada } from '../../dominio/plan-de-documento.js';

/** Un movimiento por guardar: el costo de una salida va provisional y el recálculo lo deja definitivo. */
export interface NuevoMovimiento {
  documentoId: string;
  articuloId: string;
  /** Nula solo en un movimiento de valor. */
  bodegaId: string | null;
  loteId: string | null;
  fecha: string;
  ordenDelDia: 0 | 1 | 2;
  tipo: TipoDeMovimientoGuardado;
  /** Con signo. */
  cantidad: bigint;
  cantidadEscrita: bigint | null;
  unidadEscritaId: string | null;
  costoUnitario: bigint;
  /** Con signo. */
  costoTotal: bigint;
  costoDelMetodo: boolean;
  /** La línea de la factura o nota del libro de donde viene. */
  lineaDeCompraId?: string | null;
  documentoDeCompraId?: string | null;
  /** La entrada que devuelve una devolución o que recibe la parte de una rebaja. */
  movimientoDeOrigenId?: string | null;
  lineaDeOrigenId?: string | null;
  /** Solo en un saldo inicial: el día de la compra real, que ordena su capa con PEPS. */
  fechaDeCapa?: string | null;
  /** Solo en un movimiento de valor de una rebaja: el almacén guarda su reparto con el movimiento. */
  reparto?: { base: string; parte: bigint; lineaRebajada?: LineaRebajada | null } | null;
  /** Solo en la devolución de saldo inicial: lo que aplica de la nota (INV-5e). */
  montoDeNota?: bigint | null;
}

/** El rastro de un recálculo (§5.14). */
export interface NuevoRecalculo {
  articuloId: string;
  desdeFecha: string;
  /** Nulo solo en un cambio de método. */
  documentoCausaId: string | null;
  /** Solo en un cambio de método. */
  metodoDeCosteoId?: string | null;
  causa: CausaDeRecalculo;
  salidasAfectadas: number;
  diferenciaDeCosto: bigint;
  /** Repartos (rebajas y costos adicionales) cuyo absorbido cambió (V-2). */
  repartosAfectados?: number;
  diferenciaAResultados?: bigint;
}

/**
 * El kardex del artículo y sus cachés (movimientos, capas, saldos y recálculos). La seguridad por empresa (RLS)
 * limita todo; los movimientos no llevan alcance por bodega, así que solo se leen unidos a su documento o aquí, para
 * el costeo, que necesita ver todas las bodegas.
 */
export interface AlmacenDelKardex {
  /**
   * Toma el candado compartido del cierre y el candado de cada artículo, en orden por id (R-5: dos documentos con los
   * mismos artículos no se esperan en círculo).
   */
  bloquear(articuloIds: readonly string[]): Promise<void>;
  /**
   * Toma el candado del cierre en modo exclusivo: nadie registra, anula ni recalcula movimientos hasta que termine
   * la transacción (cada uno toma ese candado compartido en `bloquear`). Se toma antes que los de los artículos.
   */
  bloquearTodoElKardex(): Promise<void>;
  /**
   * Lo que apartan las pérdidas de producción por aprobar de esos artículos, **de todas las bodegas** (función de la
   * base): no depende de lo que ve quien mueve el inventario.
   */
  cantidadesApartadas(articuloIds: readonly string[]): Promise<CantidadApartada[]>;
  /** Los vigentes del artículo con sus saldos, en cualquier orden (el motor los ordena). */
  movimientosVigentes(articuloId: string): Promise<MovimientoDelKardex[]>;
  /**
   * A dónde fue cada movimiento, también los anulados, **de todas las bodegas** (función de la base): el costeo no puede
   * depender de lo que ve quien lo causa. No va a ninguna respuesta.
   */
  destinosDeMovimientos(movimientoIds: readonly string[]): Promise<DestinoDeMovimiento[]>;
  /** De esos documentos, los que el usuario puede ver. */
  documentosVisibles(documentoIds: readonly string[]): Promise<string[]>;
  /** Cómo se llama un artículo y en qué unidad se lleva, para los errores que lo nombran. */
  articuloParaUnError(articuloId: string): Promise<ArticuloDeUnError | null>;
  /** El desglose por salida de los repartos que recibieron las entradas del artículo. */
  repartosPorSalida(articuloId: string): Promise<RepartoPorSalida[]>;
  repartosPorSalidaDelDocumento(documentoId: string): Promise<RepartoPorSalida[]>;
  guardarRepartosPorSalida(cambios: CambiosPorSalida): Promise<void>;
  /** Los movimientos de un documento, también los anulados. */
  movimientosDelDocumento(documentoId: string): Promise<MovimientoDelKardex[]>;
  /** Guarda y devuelve los movimientos con su `id` y su `secuencia`, en el mismo orden. */
  agregarMovimientos(nuevos: readonly NuevoMovimiento[]): Promise<MovimientoDelKardex[]>;
  /** Actualiza solo lo recalculado de las filas que cambiaron. */
  actualizarMovimientos(cambios: readonly CambioDeMovimiento[]): Promise<void>;
  /** Los movimientos del documento dejan de ser vigentes (anulación). */
  desactivarMovimientosDelDocumento(documentoId: string): Promise<void>;
  /** Un solo renglón deja de ser vigente (se corrigió o se quitó un saldo inicial). */
  desactivarMovimiento(movimientoId: string): Promise<void>;
  /** Con PEPS: borra y vuelve a crear las capas y consumos derivados del artículo. */
  reemplazarCapas(articuloId: string, derivado: DerivadoDePeps): Promise<void>;
  guardarSaldo(articuloId: string, saldo: SaldoDelArticulo): Promise<void>;
  /** @returns el id del rastro. */
  agregarRecalculo(recalculo: NuevoRecalculo): Promise<string>;
  /**
   * De esos artículos, los que tienen entradas vigentes sin documento de compra (entradas manuales: producción propia,
   * donación, aporte) con fecha dentro del período; la salida a obra lo avisa porque su costo no tiene factura (U-6).
   */
  articulosConEntradasSinDocumento(
    articuloIds: readonly string[],
    periodo: { desde: string; hasta: string },
  ): Promise<string[]>;
  /** Los artículos con algún movimiento vigente con fecha `>= fecha` (los que un cambio de método obliga a recalcular). */
  articulosConMovimientosDesde(fecha: string): Promise<string[]>;
}

export interface DerivadoDePeps {
  capas: readonly CapaDelRecorrido[];
  consumos: readonly ConsumoDelRecorrido[];
}
