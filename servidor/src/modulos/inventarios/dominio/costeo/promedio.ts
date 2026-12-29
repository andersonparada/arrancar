import { absorberConFactor } from './absorcion.js';
import { CostosDeSalidas } from './costos-de-salidas.js';
import { ExistenciaNegativa } from './errores.js';
import { costoUnitarioDe, proporcion, valorDe } from './escalas.js';
import { SeguimientoDeFactores, multiplicarFactores, type SalidaSeguida } from './factores.js';
import { ordenarKardex } from './orden.js';
import { Trayectorias, repartirPorSalida } from './trayectorias.js';
import type {
  EstadoDePromedio,
  Factor,
  MovimientoDeCosto,
  Recorrido,
  RepartoDeCosto,
  ResultadoDeMovimiento,
  PorSalidaDelReparto,
} from './tipos.js';

/** Costo de una salida de `cantidad`: si vacía la existencia se lleva el residuo del redondeo (§7.1). */
export function costoDeSalidaPromedio(estado: EstadoDePromedio, cantidad: bigint): bigint {
  return cantidad === estado.cantidad ? estado.valor : proporcion(estado.valor, cantidad, estado.cantidad);
}

interface Paso {
  readonly costo: bigint;
  readonly aResultados: bigint;
  readonly porSalida?: PorSalidaDelReparto[];
}

/** Lo que el seguimiento de factores necesita saber de una salida. */
function salidaSeguida({ id, devolucion }: MovimientoDeCosto): SalidaSeguida {
  if (!devolucion?.sinFactura) return { id };
  return { id, sinFactura: { entradaId: devolucion.entradaId, quedaban: devolucion.sinFactura.quedaban } };
}

/** Estado móvil del promedio ponderado; cada movimiento lo hace avanzar y devuelve lo que calculó. */
class CalculadorDePromedio {
  private cantidad: bigint;
  private valor: bigint;
  private readonly factores: SeguimientoDeFactores;

  private readonly costos: CostosDeSalidas;
  private readonly trayectorias: Trayectorias;

  constructor(
    inicial: EstadoDePromedio,
    objetivos: ReadonlySet<string>,
    memoria: { costos: CostosDeSalidas; trayectorias: Trayectorias },
  ) {
    ({ costos: this.costos, trayectorias: this.trayectorias } = memoria);
    this.cantidad = inicial.cantidad;
    this.valor = inicial.valor;
    this.factores = new SeguimientoDeFactores(objetivos, inicial.factores, memoria.trayectorias);
  }

  estado(): EstadoDePromedio {
    return { cantidad: this.cantidad, valor: this.valor, factores: this.factores.todos() };
  }

  aplicar(m: MovimientoDeCosto): ResultadoDeMovimiento {
    const paso = this.mover(m);
    this.costos.anotar(m, paso.costo);
    return {
      id: m.id,
      costo: paso.costo,
      aResultados: paso.aResultados,
      saldoCantidad: this.cantidad,
      saldoValor: this.valor,
      consumos: [],
      ...(paso.porSalida ? { porSalida: paso.porSalida } : {}),
    };
  }

  private mover(m: MovimientoDeCosto): Paso {
    if (m.tipo === 'entrada') return this.entrar(m);
    if (m.tipo === 'valor') return this.ajustarValor(m);
    if (m.tipo === 'salida') return this.sacar(m);
    return { costo: this.costoInformativo(m.cantidad), aResultados: 0n };
  }

  private entrar(m: MovimientoDeCosto): Paso {
    const valor = this.costos.valorDe(m);
    this.cantidad += m.cantidad;
    this.valor += valor;
    this.factores.alEntrar(m.id);
    return { costo: valor, aResultados: 0n };
  }

  private ajustarValor(m: MovimientoDeCosto): Paso {
    if (!m.reparto) {
      this.valor += m.valor;
      return { costo: m.valor, aResultados: 0n };
    }
    const factor = this.cantidad === 0n ? { numerador: 0n, denominador: 1n } : this.factorDe(m.reparto);
    const a = absorberConFactor(m.reparto.parte, factor, this.valor);
    this.valor += a.absorbido;
    const puntos = this.trayectorias.completa(m.reparto.entradaId, m.reparto);
    const porSalida = repartirPorSalida(m.reparto.parte, puntos);
    return { costo: a.absorbido, aResultados: a.aResultados, porSalida };
  }

  private factorDe(reparto: RepartoDeCosto): Factor {
    const propio = this.factores.de(reparto.entradaId);
    return reparto.factorPrevio ? multiplicarFactores(reparto.factorPrevio, propio) : propio;
  }

  private sacar(m: MovimientoDeCosto): Paso {
    if (m.cantidad > this.cantidad)
      throw new ExistenciaNegativa(m.fecha, m.cantidad - this.cantidad, { movimientoId: m.id });
    const costo = this.costoDeSalida(m);
    this.factores.alSalir(this.cantidad, m.cantidad, salidaSeguida(m));
    this.cantidad -= m.cantidad;
    this.valor -= costo;
    return { costo, aResultados: this.vaciarResiduo() };
  }

  /** Una devolución sale al costo de su entrada, sin pasar de lo que vale el artículo (§7.4). */
  private costoDeSalida(m: MovimientoDeCosto): bigint {
    if (!m.devolucion) return costoDeSalidaPromedio({ cantidad: this.cantidad, valor: this.valor }, m.cantidad);
    const deLaEntrada = valorDe(m.devolucion.costoUnitario, m.cantidad);
    return deLaEntrada < this.valor ? deLaEntrada : this.valor;
  }

  /** Sin existencia no puede quedar valor: el residuo de una devolución va a resultados (VC-1). */
  private vaciarResiduo(): bigint {
    if (this.cantidad !== 0n || this.valor === 0n) return 0n;
    const residuo = this.valor;
    this.valor = 0n;
    return residuo;
  }

  private costoInformativo(cantidad: bigint): bigint {
    return this.cantidad > 0n ? valorDe(costoUnitarioDe(this.valor, this.cantidad), cantidad) : 0n;
  }
}

function objetivosDeReparto(movimientos: readonly MovimientoDeCosto[]): Set<string> {
  const ids = new Set<string>();
  for (const m of movimientos) if (m.reparto) ids.add(m.reparto.entradaId);
  return ids;
}

export interface OpcionesDelPromedio {
  /** Las entradas anteriores al punto de partida cuyo factor se lleva y se devuelve en `estado.factores`. */
  entradasSeguidas?: readonly string[];
  /** Lo que costaron las salidas de los tramos anteriores (para el valor de las devoluciones de venta). */
  costos?: CostosDeSalidas;
  /** Las trayectorias de los tramos anteriores. */
  trayectorias?: Trayectorias;
}

/**
 * Recorre en el orden del kardex los movimientos que siguen a `inicial` (el saldo del movimiento vigente
 * anterior, o cero) con promedio ponderado móvil. Lanza `ExistenciaNegativa` si en algún punto no alcanza.
 * Los movimientos de valor con `reparto` recalculan lo absorbido con el factor exacto (§7.5); por eso un cambio
 * en una salida anterior cambia también los repartos al recorrer de nuevo. `entradasSeguidas` son las entradas
 * anteriores al punto de partida cuyo factor se lleva y se devuelve en `estado.factores`.
 */
export function recalcularPromedio(
  movimientos: readonly MovimientoDeCosto[],
  inicial: EstadoDePromedio = { cantidad: 0n, valor: 0n },
  opciones: OpcionesDelPromedio = {},
): Recorrido<EstadoDePromedio> {
  const objetivos = objetivosDeReparto(movimientos);
  for (const id of opciones.entradasSeguidas ?? []) objetivos.add(id);
  const { costos = new CostosDeSalidas(), trayectorias = new Trayectorias() } = opciones;
  const calculador = new CalculadorDePromedio(inicial, objetivos, { costos, trayectorias });
  const resultados = ordenarKardex(movimientos).map((m) => calculador.aplicar(m));
  return { resultados, estado: calculador.estado() };
}
