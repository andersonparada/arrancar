import { absorberConFactor } from './absorcion.js';
import { CostosDeSalidas } from './costos-de-salidas.js';
import { ExistenciaNegativa } from './errores.js';
import { costoUnitarioDe, proporcion, valorDe } from './escalas.js';
import { entradasPorSeguir } from './entradas-por-seguir.js';
import { SeguimientoDeFactores, multiplicarFactores, type SalidaSeguida } from './factores.js';
import { devolucionesPorDescontar, ordenarKardex, seguidosDe } from './orden.js';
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

function factorDe(factores: SeguimientoDeFactores, { entradaId, factorPrevio }: RepartoDeCosto): Factor {
  const propio = factores.de(entradaId);
  return factorPrevio ? multiplicarFactores(factorPrevio, propio) : propio;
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

  aplicar(m: MovimientoDeCosto, porDevolver: readonly MovimientoDeCosto[]): ResultadoDeMovimiento {
    const paso = this.mover(m, porDevolver);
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

  private mover(m: MovimientoDeCosto, porDevolver: readonly MovimientoDeCosto[]): Paso {
    if (m.tipo === 'entrada') return this.entrar(m);
    if (m.tipo === 'valor') return this.ajustarValor(m, porDevolver);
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

  private ajustarValor(m: MovimientoDeCosto, porDevolver: readonly MovimientoDeCosto[]): Paso {
    if (!m.reparto) {
      this.valor += m.valor;
      return { costo: m.valor, aResultados: 0n };
    }
    const { factor, puntos, valorQueQueda } = this.sinLoPorDevolver(m.reparto, porDevolver);
    const a = absorberConFactor(m.reparto.parte, factor, valorQueQueda);
    this.valor += a.absorbido;
    const porSalida = repartirPorSalida(m.reparto.parte, puntos);
    return { costo: a.absorbido, aResultados: a.aResultados, porSalida };
  }

  /** El factor, el valor y la trayectoria del reparto como si esas devoluciones ya hubieran salido. */
  private sinLoPorDevolver(reparto: RepartoDeCosto, porDevolver: readonly MovimientoDeCosto[]) {
    const trayectorias = this.trayectorias.copia();
    const factores = this.factores.copia(trayectorias);
    let { cantidad, valor } = this;
    for (const d of porDevolver) {
      if (!factores.tiene(d.devolucion!.entradaId)) continue;
      factores.alSalir(cantidad, d.cantidad, salidaSeguida(d));
      cantidad -= d.cantidad < cantidad ? d.cantidad : cantidad;
      const devuelto = valorDe(d.devolucion!.costoUnitario, d.cantidad);
      valor -= devuelto < valor ? devuelto : valor;
    }
    const factor = cantidad === 0n ? { numerador: 0n, denominador: 1n } : factorDe(factores, reparto);
    return { factor, valorQueQueda: valor, puntos: trayectorias.completa(reparto.entradaId, reparto) };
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

export interface OpcionesDelPromedio {
  /** Las entradas anteriores al punto de partida cuyo factor se lleva y se devuelve en `estado.factores`. */
  entradasSeguidas?: readonly string[];
  /** Lo que costaron las salidas de los tramos anteriores (para el valor de las devoluciones de venta). */
  costos?: CostosDeSalidas;
  /** Las trayectorias de los tramos anteriores. */
  trayectorias?: Trayectorias;
  /** Los movimientos de tramos posteriores que un reparto de este debe mirar (lo devuelto sin factura). */
  posteriores?: readonly MovimientoDeCosto[];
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
  const objetivos = new Set(entradasPorSeguir(movimientos));
  for (const id of opciones.entradasSeguidas ?? []) objetivos.add(id);
  const { costos = new CostosDeSalidas(), trayectorias = new Trayectorias() } = opciones;
  const calculador = new CalculadorDePromedio(inicial, objetivos, { costos, trayectorias });
  const ordenados = ordenarKardex(movimientos);
  const todos = seguidosDe(ordenados, opciones.posteriores);
  const resultados = ordenados.map((m, i) => calculador.aplicar(m, devolucionesPorDescontar(todos, i)));
  return { resultados, estado: calculador.estado() };
}
