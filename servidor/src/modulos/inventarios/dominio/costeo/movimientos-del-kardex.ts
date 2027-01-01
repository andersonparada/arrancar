import type { TipoDeMovimientoGuardado } from '../movimiento.js';
import type { MovimientoDeCantidad } from './cantidades-por-clave.js';
import { CapaNoDisponible } from './errores.js';
import type { TipoDeInventario } from '../tipos-de-inventario.js';
import type { MovimientoDeCosto, TipoDeMovimiento } from './tipos.js';

/**
 * Un movimiento tal como está guardado en el kardex (§5.10), en enteros: cantidades en diezmilésimas con signo, costos
 * unitarios en millonésimas y dinero en centavos con signo.
 */
export interface MovimientoDelKardex {
  readonly id: string;
  readonly documentoId: string;
  readonly articuloId: string;
  readonly bodegaId: string | null;
  readonly loteId: string | null;
  readonly fecha: string;
  readonly secuencia: number;
  readonly tipo: TipoDeMovimientoGuardado;
  /** El tipo de inventario del artículo cuando se registró. Sin dato en pruebas del motor. */
  readonly tipoDeInventario?: TipoDeInventario;
  readonly cantidad: bigint;
  readonly costoTotal: bigint;
  readonly costoUnitario: bigint;
  /** Si el método calcula su costo (lo que un recálculo puede cambiar). */
  readonly costoDelMetodo: boolean;
  readonly saldoCantidad: bigint;
  readonly saldoValor: bigint;
  readonly montoAResultados: bigint;
  /** La entrada que devuelve una devolución o que recibe la parte de una rebaja. */
  readonly movimientoDeOrigenId?: string | null;
  /** La línea del Libro de compras de donde viene (recepción, devolución, rebaja). */
  readonly lineaDeCompraId?: string | null;
  /** El documento del libro (factura o nota) de la línea. */
  readonly documentoDeCompraId?: string | null;
  /** Solo en el movimiento de valor de un reparto: lo que le toca a su entrada (con signo, es fijo). */
  readonly parteDeReparto?: bigint | null;
  /** Solo en la devolución de saldo inicial: lo que aplica de la nota (es fijo; el recálculo no lo toca). */
  readonly montoDeNota?: bigint | null;
  /** Renglón de una corrección de peso: su costo es fijo y `movimientoDeOrigenId` es la entrada del lote. */
  readonly deCorreccion?: boolean;
  /** Solo en un movimiento de saldo inicial: el día de la compra real, que ordena su capa con PEPS. */
  readonly fechaDeCapa?: string | null;
  /** Falso cuando se anuló su documento o se quitó el renglón. */
  readonly vigente?: boolean;
}

/** El tipo del motor: la mitad de un traslado es de entrada o de salida según el signo de su cantidad. */
export function tipoParaElMotor(m: Pick<MovimientoDelKardex, 'tipo' | 'cantidad'>): TipoDeMovimiento {
  if (m.tipo !== 'traslado') return m.tipo;
  return m.cantidad > 0n ? 'traslado_de_entrada' : 'traslado_de_salida';
}

const magnitud = (cantidad: bigint): bigint => (cantidad < 0n ? -cantidad : cantidad);

/** Lo que el motor de costeo necesita de un movimiento: su posición, su cantidad en positivo y lo que aporta. */
export function aMovimientoDeCosto(m: MovimientoDelKardex): MovimientoDeCosto {
  return {
    id: m.id,
    fecha: m.fecha,
    secuencia: m.secuencia,
    tipo: tipoParaElMotor(m),
    cantidad: magnitud(m.cantidad),
    valor: m.tipo === 'entrada' || m.tipo === 'valor' ? m.costoTotal : 0n,
    fechaDeCapa: m.fechaDeCapa ?? null,
    ...(esDevolucionDeVenta(m) ? { enOrdenDeSalida: true } : {}),
    ...(m.deCorreccion ? { deCorreccion: true } : {}),
  };
}

/** Un movimiento de valor que recibe la parte de un reparto: el motor calcula cuánto absorbe la existencia. */
export const esDeReparto = (m: MovimientoDelKardex): boolean =>
  m.tipo === 'valor' && !!m.movimientoDeOrigenId && typeof m.parteDeReparto === 'bigint';

/**
 * La entrada de una devolución de venta: apunta a la salida que devuelve y su costo lo calcula el método
 * (`costo_del_metodo`); ninguna otra entrada lo tiene.
 */
export const esDevolucionDeVenta = (m: MovimientoDelKardex): boolean =>
  m.tipo === 'entrada' && m.costoDelMetodo && !!m.movimientoDeOrigenId;

/** Una salida que devuelve una entrada: sale a su costo, no al del método. */
export const esDevolucion = (m: MovimientoDelKardex): boolean =>
  m.tipo === 'salida' && !!m.movimientoDeOrigenId && !m.deCorreccion;

/** El signo de la cantidad y del costo ya viene guardado: positivo si entra, negativo si sale. */
function correccionDe(m: MovimientoDelKardex) {
  const deValor = m.tipo === 'valor';
  return {
    documentoId: m.documentoId,
    entradaId: m.movimientoDeOrigenId!,
    cantidad: deValor ? 0n : m.cantidad,
    costo: deValor ? 0n : m.costoTotal,
  };
}

/** Lo que el motor necesita de lo guardado: además de la posición y la cantidad, el reparto o la devolución. */
function extrasDeCosto(m: MovimientoDelKardex, porId: ReadonlyMap<string, MovimientoDelKardex>) {
  const reparto = { entradaId: m.movimientoDeOrigenId!, parte: m.parteDeReparto! };
  if (esDeReparto(m)) return { reparto, ...(m.deCorreccion ? { correccion: correccionDe(m) } : {}) };
  if (m.deCorreccion) return { correccion: correccionDe(m) };
  if (esDevolucionDeVenta(m)) return { devolucionDeVenta: { salidaId: m.movimientoDeOrigenId! } };
  if (!esDevolucion(m)) return {};
  const entrada = porId.get(m.movimientoDeOrigenId!);
  if (!entrada) throw new CapaNoDisponible(m.movimientoDeOrigenId!);
  return { devolucion: { entradaId: entrada.id, costoUnitario: entrada.costoUnitario } };
}

/** Todos los movimientos vigentes del artículo, listos para el motor (con repartos y devoluciones). */
export function aMovimientosDeCosto(guardados: readonly MovimientoDelKardex[]): MovimientoDeCosto[] {
  const porId = new Map(guardados.map((m) => [m.id, m]));
  return guardados.map((m) => ({ ...aMovimientoDeCosto(m), ...extrasDeCosto(m, porId) }));
}

/** Lo que la revisión de cantidades por bodega y lote necesita; los de valor no tienen bodega y no cuentan. */
export function aMovimientoDeCantidad(m: MovimientoDelKardex): MovimientoDeCantidad {
  return {
    id: m.id,
    fecha: m.fecha,
    secuencia: m.secuencia,
    tipo: tipoParaElMotor(m),
    ...(m.deCorreccion ? { deCorreccion: true } : {}),
    clave: `${m.bodegaId ?? ''}|${m.loteId ?? ''}`,
    cantidad: magnitud(m.cantidad),
    ...(esDevolucionDeVenta(m) ? { enOrdenDeSalida: true } : {}),
  };
}

/** Los movimientos como si las entradas corregidas se hubieran anotado bien: sin los renglones de sus correcciones. */
export function cantidadesCorregidas(guardados: readonly MovimientoDelKardex[]): MovimientoDelKardex[] {
  const cambios = new Map<string, bigint>();
  for (const m of guardados) {
    if (!m.deCorreccion || m.tipo === 'valor') continue;
    cambios.set(m.movimientoDeOrigenId!, (cambios.get(m.movimientoDeOrigenId!) ?? 0n) + m.cantidad);
  }
  return guardados
    .filter((m) => !m.deCorreccion)
    .map((m) => ({ ...m, cantidad: m.cantidad + (cambios.get(m.id) ?? 0n) }));
}
