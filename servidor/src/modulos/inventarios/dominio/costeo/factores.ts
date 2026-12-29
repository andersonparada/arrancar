import { FactorInicialFaltante } from './errores.js';
import type { Trayectorias } from './trayectorias.js';
import type { Factor } from './tipos.js';

const UNO: Factor = { numerador: 1n, denominador: 1n };

function mcd(a: bigint, b: bigint): bigint {
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

function reducir(factor: Factor): Factor {
  const divisor = mcd(factor.numerador, factor.denominador);
  return divisor <= 1n ? factor : { numerador: factor.numerador / divisor, denominador: factor.denominador / divisor };
}

/** Producto exacto de dos factores. */
export function multiplicarFactores(a: Factor, b: Factor): Factor {
  return reducir({ numerador: a.numerador * b.numerador, denominador: a.denominador * b.denominador });
}

/**
 * El factor de una entrada cuando de ella se devuelven `cantidad` antes de su factura: esas unidades salen de lo que
 * queda y también de lo que se compra, `f' = (f·N − q) / (N − q)` con `N` lo que se podía facturar.
 */
export function sinLoDevuelto({ numerador, denominador }: Factor, cantidad: bigint, quedaban: bigint): Factor {
  const resto = numerador * quedaban - cantidad * denominador;
  if (quedaban <= cantidad || resto <= 0n) return { numerador: 0n, denominador: 1n };
  return reducir({ numerador: resto, denominador: denominador * (quedaban - cantidad) });
}

export interface SalidaSeguida {
  readonly id?: string;
  /** La salida devuelve a esta entrada antes de su factura. */
  readonly sinFactura?: { readonly entradaId: string; readonly quedaban: bigint };
}

const CERO: Factor = { numerador: 0n, denominador: 1n };

/**
 * Lo que les queda a las demás entradas cuando una devolución no cabe en lo que queda de la suya (`q > f·N`): el
 * faltante sale del resto de la existencia en proporción, `(C − q) / (C − f·N)`. Nulo si cabe.
 */
function quedaDelResto(
  { numerador, denominador }: Factor,
  { existencia, cantidad, quedaban }: { existencia: bigint; cantidad: bigint; quedaban: bigint },
): Factor | null {
  const propias = numerador * quedaban;
  if (cantidad * denominador <= propias) return null;
  const resto = existencia * denominador - propias;
  const queda = (existencia - cantidad) * denominador;
  return resto <= 0n || queda <= 0n ? CERO : { numerador: queda, denominador: resto };
}

interface DevolucionSeguida {
  readonly existencia: bigint;
  readonly cantidad: bigint;
  readonly quedaban: bigint;
  readonly entradaId: string;
  readonly salidaId: string;
}

/**
 * Factor exacto del promedio (§7.5): `f = Π (1 − q_s / C_s)` sobre las salidas desde que entró cada entrada,
 * como fracción de enteros (numerador `Π (C_s − q_s)`, denominador `Π C_s`) sin coma flotante. Solo sigue a las
 * entradas que reciben repartos o una devolución antes de su factura. Las entradas posteriores y los traslados no
 * lo cambian. Esa devolución sale primero de lo que queda de su propia entrada y no toca a las demás.
 * Una entrada con reparto que no aparece en el recorrido necesita su factor inicial: no se supone 1.
 */
export class SeguimientoDeFactores {
  private readonly factores = new Map<string, Factor>();
  private readonly objetivos: ReadonlySet<string>;

  constructor(
    objetivos: ReadonlySet<string>,
    iniciales: ReadonlyMap<string, Factor> = new Map(),
    private readonly trayectorias?: Trayectorias,
  ) {
    this.objetivos = objetivos;
    for (const id of objetivos) {
      const inicial = iniciales.get(id);
      if (inicial) this.factores.set(id, inicial);
    }
  }

  /** Una entrada que se registra en el recorrido empieza en 1: las salidas anteriores no la tocaron. */
  alEntrar(id: string): void {
    if (!this.objetivos.has(id)) return;
    this.factores.set(id, UNO);
    this.trayectorias?.reiniciar(id);
  }

  /** Una salida de `cantidad` cuando había `existenciaAntes` en el artículo. */
  alSalir(existenciaAntes: bigint, cantidad: bigint, salida: SalidaSeguida = {}): void {
    if (existenciaAntes <= 0n || cantidad <= 0n) return;
    const { id: salidaId = '', sinFactura } = salida;
    const propio = sinFactura && this.factores.get(sinFactura.entradaId);
    if (propio) this.devolver(propio, { existencia: existenciaAntes, cantidad, salidaId, ...sinFactura });
    else this.consumirTodas({ numerador: existenciaAntes - cantidad, denominador: existenciaAntes }, salidaId);
  }

  /** La devolución antes de la factura: sale de su entrada y, solo si no le alcanza, de las demás. */
  private devolver(propio: Factor, salida: DevolucionSeguida): void {
    const { entradaId, cantidad, quedaban, salidaId } = salida;
    const queda = quedaDelResto(propio, salida);
    this.excluir(entradaId, cantidad, quedaban);
    if (queda) this.consumirTodas(queda, salidaId, entradaId);
  }

  private consumirTodas(queda: Factor, salidaId: string, salvo?: string): void {
    for (const [id, f] of this.factores) {
      if (id !== salvo) this.consumir(id, multiplicarFactores(f, queda), salidaId);
    }
  }

  /** Para calcular «como si» sin tocar el seguimiento del recorrido. */
  copia(trayectorias: Trayectorias): SeguimientoDeFactores {
    return new SeguimientoDeFactores(this.objetivos, this.factores, trayectorias);
  }

  tiene(id: string): boolean {
    return this.factores.has(id);
  }

  private consumir(id: string, factor: Factor, salidaId: string): void {
    this.factores.set(id, factor);
    this.trayectorias?.anotar(id, { salidaId, factor });
  }

  private excluir(id: string, cantidad: bigint, quedaban: bigint): void {
    this.factores.set(id, sinLoDevuelto(this.factores.get(id)!, cantidad, quedaban));
    this.trayectorias?.excluir(id, cantidad, quedaban);
  }

  /** Falla si la entrada recibe un reparto, no entra en el recorrido y no trae factor inicial. */
  de(id: string): Factor {
    const factor = this.factores.get(id);
    if (!factor) throw new FactorInicialFaltante(id);
    return factor;
  }

  todos(): ReadonlyMap<string, Factor> {
    return new Map(this.factores);
  }
}
