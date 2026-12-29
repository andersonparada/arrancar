import type { EstadoDeConteo } from '../../dominio/conteo.js';

/** Una línea de un conteo tal como se guarda (§5.18), con las cantidades en diezmilésimas de la unidad base. */
export interface LineaDeConteoGuardada {
  articuloId: string;
  loteId: string | null;
  existenciaTeorica: bigint;
  existenciaAlCerrar: bigint | null;
  contado: bigint | null;
  leidoPorCodigo: boolean;
  observacion: string | null;
}

export interface ConteoGuardado {
  id: string;
  numero: number;
  bodegaId: string;
  categoriaId: string | null;
  congeladoEn: Date;
  fecha: string;
  bloqueaLaBodega: boolean;
  estado: EstadoDeConteo;
  participantes: string | null;
  observaciones: string | null;
  /** Quien lo abrió. */
  creadoPor: string | null;
}

/** Lo que se contó de un artículo y lote: si la línea no existe (no estaba en la lista) se agrega con teórica 0. */
export interface ConteoDeLinea {
  articuloId: string;
  loteId: string | null;
  contado: bigint;
  leidoPorCodigo: boolean;
  observacion: string | null;
  contadoPor: string;
  contadoEn: Date;
}

/** Lo que queda de cada línea al cerrar: la existencia de la bodega en ese momento y lo contado (cero si nadie contó). */
export interface LineaAlCerrar {
  articuloId: string;
  loteId: string | null;
  existenciaAlCerrar: bigint;
}

export interface CierreDeConteo {
  usuarioId: string;
  ahora: Date;
  participantes: string | null;
  lineas: readonly LineaAlCerrar[];
}

export interface AnulacionDeConteo {
  usuarioId: string;
  ahora: Date;
  motivo: string;
}

/** Cuánto hay de un artículo y lote en una bodega. */
export interface ExistenciaDeLaBodega {
  articuloId: string;
  loteId: string | null;
  cantidad: bigint;
}

/** Guarda los conteos y sus líneas. La seguridad por bodega (RLS) limita lo que cada usuario encuentra. */
export interface RepositorioDeConteos {
  /**
   * Toma el candado de la bodega (exclusivo) hasta el fin de la transacción: ningún movimiento en camino se cuela
   * entre la revisión de «¿hay conteo?» y el inicio del conteo.
   */
  bloquearLaBodega(bodegaId: string): Promise<void>;
  /** Si la bodega tiene un conteo en curso que el usuario ve. */
  hayConteoEnCurso(bodegaId: string): Promise<boolean>;
  /** Si la bodega tiene pérdidas de producción por aprobar (PRO-0b). */
  hayPerdidasPorAprobar(bodegaId: string): Promise<boolean>;
  /** Las existencias con cantidad mayor que cero de la bodega, solo de la categoría si se pide una. */
  existenciasDeLaBodega(bodegaId: string, categoriaId: string | null): Promise<ExistenciaDeLaBodega[]>;
  /** Si la bodega tiene movimientos vigentes con fecha posterior a la dada. */
  hayMovimientosDespuesDe(bodegaId: string, fecha: string): Promise<boolean>;
  /**
   * La existencia de cada línea del conteo en el momento en que se contó: su teórica más los movimientos vigentes de
   * la bodega, de ese artículo y lote, registrados después de congelar y hasta que se contó (`hasta` para la que
   * nadie contó). Así no cuenta lo que entró o salió después de contarla ni depende de la categoría actual del artículo.
   */
  existenciaDeLasLineas(conteoId: string, hasta: Date): Promise<ExistenciaDeLaBodega[]>;
  agregar(conteo: ConteoGuardado, lineas: readonly LineaDeConteoGuardada[]): Promise<void>;
  /**
   * Nulo si no existe o la bodega no es de las que el usuario ve. Con `bloqueo`, toma la fila hasta el fin de la
   * transacción: `compartido` para contar (varios a la vez) y `exclusivo` para cerrar o anular.
   */
  buscar(id: string, bloqueo?: 'compartido' | 'exclusivo'): Promise<ConteoGuardado | null>;
  lineas(conteoId: string): Promise<LineaDeConteoGuardada[]>;
  /** Si la categoría existe en la empresa. */
  existeLaCategoria(categoriaId: string): Promise<boolean>;
  /** La categoría de un artículo, para saber si entra en un conteo parcial. Nulo si el artículo no existe. */
  categoriaDelArticulo(articuloId: string): Promise<{ categoriaId: string | null } | null>;
  /** El artículo que lleva ese código (o código de barras) en la empresa; nulo si no hay. */
  articuloPorCodigo(codigo: string): Promise<string | null>;
  contar(conteoId: string, conteo: ConteoDeLinea): Promise<void>;
  /** Pasa el conteo a `cerrado`, guarda la existencia de cada línea y confirma como cero las no contadas. */
  cerrar(conteoId: string, cierre: CierreDeConteo): Promise<void>;
  anular(conteoId: string, anulacion: AnulacionDeConteo): Promise<void>;
}
