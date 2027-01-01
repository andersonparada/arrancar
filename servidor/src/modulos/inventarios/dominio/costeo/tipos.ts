/**
 * Orden dentro del día: primero las entradas, luego los valores y al final las salidas (§7.2). Las dos mitades
 * de un traslado son neutras para el costo: la de destino va con las entradas y la de origen con las salidas.
 */
export type TipoDeMovimiento = 'entrada' | 'traslado_de_entrada' | 'valor' | 'salida' | 'traslado_de_salida';

export type MetodoDeCosteo = 'promedio_ponderado' | 'peps';

/** Lo mínimo para ubicar un movimiento en el kardex. */
export interface PosicionEnKardex {
  readonly fecha: string; // AAAA-MM-DD
  readonly secuencia: number;
  readonly tipo: TipoDeMovimiento;
  /**
   * Solo en la entrada de una devolución de venta: dentro del día va con las salidas (después de la salida que devuelve,
   * que puede ser del mismo día), no con las entradas.
   */
  readonly enOrdenDeSalida?: boolean;
  /**
   * Movimiento de una corrección de peso de un lote: dentro del día va con los valores (después de las entradas y antes
   * de las salidas), en el orden en que se registraron.
   */
  readonly deCorreccion?: boolean;
}

/** Reparto de un costo adicional o rebaja: la parte que le tocó a una entrada, que el motor divide en absorbido y a resultados. */
export interface RepartoDeCosto {
  readonly entradaId: string;
  /** Con signo: negativa en una rebaja. */
  readonly parte: bigint;
  /**
   * Solo lo pone el recorrido por tramos: el factor que la entrada ya traía del promedio cuando su capa pasó a una
   * apertura PEPS; se multiplica por la fracción restante de la apertura.
   */
  readonly factorPrevio?: Factor;
  /** Con `factorPrevio`: lo que la entrada llevaba de salidas antes de pasar a la capa de apertura. */
  readonly trayectoriaPrevia?: readonly PuntoDeTrayectoria[];
}

/** La fracción de una entrada que queda después de una salida. */
export interface PuntoDeTrayectoria {
  readonly salidaId: string;
  readonly factor: Factor;
}

/** La parte de un reparto que se llevó una salida (con el signo del reparto). */
export interface PorSalidaDelReparto {
  readonly salidaId: string;
  readonly monto: bigint;
}

/** Devolución a proveedor: sale al costo unitario (millonésimas) de la entrada que devuelve (§7.4). */
export interface DevolucionAProveedor {
  readonly entradaId: string;
  readonly costoUnitario: bigint;
  /**
   * Solo al devolver antes de la factura: cuánto de la entrada se podía facturar todavía. Lo devuelto no se compra, así
   * que no absorbe ningún reparto posterior de su entrada.
   */
  readonly sinFactura?: { readonly quedaban: bigint };
}

/**
 * Movimiento de la línea del costo de un artículo en la empresa. `cantidad` en diezmilésimas, `valor` en
 * centavos: el costo de la entrada, el ajuste de un movimiento de valor (con signo), y se ignora en la
 * salida (el motor lo calcula). `capaId` solo sirve a PEPS en un movimiento de valor sin `reparto`: la entrada que
 * recibe. Con `reparto` el motor calcula lo absorbido (§7.5) y se ignora `valor`. En los traslados `cantidad` va
 * en positivo y solo sirve para el costo informativo.
 */
export interface MovimientoDeCosto extends PosicionEnKardex {
  readonly id: string;
  readonly cantidad: bigint;
  readonly valor: bigint;
  readonly capaId?: string;
  /** Solo en un saldo inicial con PEPS: el día de la compra real, que ordena su capa (la posición sigue siendo `fecha`). */
  readonly fechaDeCapa?: string | null;
  readonly reparto?: RepartoDeCosto;
  /** Solo en salidas: una devolución a proveedor. */
  readonly devolucion?: DevolucionAProveedor;
  /**
   * Solo en la entrada de una devolución de venta: la salida que devuelve. Su valor es la parte del costo **ya
   * recalculado** de esa salida (A-15); `valor` solo cuenta si el recorrido no ve la salida (no cambió).
   */
  readonly devolucionDeVenta?: { readonly salidaId: string };
  /** Solo en una corrección de peso: de qué entrada y cuánto le cambia. */
  readonly correccion?: CorreccionDeEntrada;
}

/** Lo que un renglón de una corrección de peso le hace a la entrada del lote. */
export interface CorreccionDeEntrada {
  readonly documentoId: string;
  readonly entradaId: string;
  /** Diezmilésimas con signo: lo que de verdad entró menos lo anotado; cero en el renglón de solo valor. */
  readonly cantidad: bigint;
  /** El costo fijo con que entra (+) o sale (−) esa cantidad; cero en el renglón de solo valor. */
  readonly costo: bigint;
}

/** De qué capa salió cuánto (PEPS). */
export interface ConsumoDeCapa {
  readonly capaId: string;
  readonly cantidad: bigint;
  readonly valor: bigint;
}

/** Lo que el motor calcula para cada movimiento y el saldo del artículo justo después de él. */
export interface ResultadoDeMovimiento {
  readonly id: string;
  /**
   * Costo de la salida; en entradas y valores, el valor que aportan (lo absorbido si hay reparto); en un traslado,
   * el costo informativo (en positivo).
   */
  readonly costo: bigint;
  /**
   * Lo que va a resultados: la parte no absorbida de un reparto, o el residuo que una devolución saca del valor
   * además de su costo (VC-1).
   */
  readonly aResultados: bigint;
  readonly saldoCantidad: bigint;
  readonly saldoValor: bigint;
  readonly consumos: readonly ConsumoDeCapa[];
  /** Solo en un movimiento de reparto: lo que de su parte ya se había ido en cada salida. */
  readonly porSalida?: readonly PorSalidaDelReparto[];
}

/** Fracción `numerador / denominador` de una entrada que sigue en existencia (promedio, §7.5). */
export interface Factor {
  readonly numerador: bigint;
  readonly denominador: bigint;
}

export interface EstadoDePromedio {
  readonly cantidad: bigint;
  readonly valor: bigint;
  /**
   * Factor de las entradas que reciben repartos, por id. Al recalcular desde un punto, trae el de las entradas
   * anteriores a él; las que no vengan se toman con factor 1 desde el inicio del recorrido.
   */
  readonly factores?: ReadonlyMap<string, Factor>;
}

/** Capa de una entrada (PEPS); su `id` es el del movimiento de entrada. */
export interface Capa {
  readonly id: string;
  readonly fecha: string;
  readonly secuencia: number;
  readonly cantidadInicial: bigint;
  readonly cantidadRestante: bigint;
  readonly valorRestante: bigint;
  /** Lo devuelto de esta entrada antes de su factura; solo vive en el recorrido. */
  readonly devueltaSinFactura?: bigint;
}

/** Resultado de recorrer una secuencia: lo calculado y cómo queda el artículo al final. */
export interface Recorrido<E> {
  readonly resultados: readonly ResultadoDeMovimiento[];
  readonly estado: E;
}
