import { CostosDeSalidas } from './costos-de-salidas.js';
import { factorDeCapa } from './devolucion-peps.js';
import { entradasPorSeguir } from './entradas-por-seguir.js';
import { multiplicarFactores } from './factores.js';
import { ordenarKardex } from './orden.js';
import { recalcularPeps, saldoDeCapas } from './peps.js';
import { recalcularPromedio } from './promedio.js';
import { Trayectorias } from './trayectorias.js';
import type {
  Capa,
  EstadoDePromedio,
  Factor,
  MetodoDeCosteo,
  MovimientoDeCosto,
  PuntoDeTrayectoria,
  RepartoDeCosto,
  ResultadoDeMovimiento,
} from './tipos.js';

/** El método que rige desde un día (un cambio autorizado por la SAT rige desde un 1 de enero, V-1). */
export interface TramoDeMetodo {
  readonly desde: string;
  readonly metodo: MetodoDeCosteo;
}

/** Lo que dejó recorrer todo el kardex: lo calculado y, si algún tramo fue PEPS, todas sus capas. */
export interface RecorridoPorTramos {
  readonly resultados: readonly ResultadoDeMovimiento[];
  /** Nulo si ningún tramo usó PEPS. Las capas que pasaron a promedio quedan en cero (sus consumos siguen ahí). */
  readonly capas: readonly Capa[] | null;
}

/** Ordena los tramos y junta los vecinos del mismo método: un método repetido no cambia nada. */
export function normalizarTramos(tramos: readonly TramoDeMetodo[]): TramoDeMetodo[] {
  const ordenados = [...tramos].sort((a, b) => a.desde.localeCompare(b.desde));
  return ordenados.filter((tramo, i) => i === 0 || tramo.metodo !== ordenados[i - 1]!.metodo);
}

const UNO: Factor = { numerador: 1n, denominador: 1n };

const quedaEnCero = (capa: Capa): Capa => ({ ...capa, cantidadRestante: 0n, valorRestante: 0n });

/** El tramo al que pertenece un día: el último que ya empezó (el primero si es anterior a todos). */
function tramoDe(tramos: readonly TramoDeMetodo[], fecha: string): number {
  let elegido = 0;
  tramos.forEach((tramo, i) => {
    if (tramo.desde <= fecha) elegido = i;
  });
  return elegido;
}

/**
 * Recorre los movimientos por tramos de método (§3.3, §7.3). Al cambiar de método la existencia pasa **con el mismo
 * valor** (P-1 = a, sin ajuste): de promedio a PEPS, una sola capa al costo promedio; de PEPS a promedio, el promedio
 * es el valor de las capas entre su cantidad. La capa de apertura toma el id de la última entrada anterior que todavía
 * no tenga capa, y lo que apuntaba a entradas anteriores (valores, repartos, devoluciones) apunta a ella.
 */
class RecorredorPorTramos {
  private readonly resultados: ResultadoDeMovimiento[] = [];
  private promedio: EstadoDePromedio = { cantidad: 0n, valor: 0n };
  private vivas: Capa[] = [];
  private readonly terminadas: Capa[] = [];
  private readonly entradasVistas: MovimientoDeCosto[] = [];
  private huboPeps = false;
  /** Entradas anteriores a una apertura PEPS y la capa de apertura que las representa. */
  private readonly aperturaDe = new Map<string, string>();
  /** Factor que cada entrada anterior a una apertura ya traía del promedio, para no perderlo al absorber un reparto. */
  private readonly factorPrevioDe = new Map<string, Factor>();
  private entradasSeguidas: readonly string[] = [];
  private readonly costos = new CostosDeSalidas();
  private readonly trayectorias = new Trayectorias();
  /** Lo que cada entrada anterior a una apertura llevaba ya de salidas. */
  private readonly trayectoriaPreviaDe = new Map<string, readonly PuntoDeTrayectoria[]>();

  recorrer(tramos: readonly TramoDeMetodo[], movimientos: readonly MovimientoDeCosto[]): RecorridoPorTramos {
    this.entradasSeguidas = entradasPorSeguir(movimientos);
    const grupos = tramos.map(() => [] as MovimientoDeCosto[]);
    for (const m of ordenarKardex(movimientos)) grupos[tramoDe(tramos, m.fecha)]!.push(m);
    tramos.forEach((tramo, i) => this.correrTramo(tramo.metodo, grupos, i));
    return { resultados: this.resultados, capas: this.huboPeps ? [...this.terminadas, ...this.vivas] : null };
  }

  /** Lo devuelto en tramos posteriores también cuenta: un cambio de método no altera los repartos de antes de él. */
  private correrTramo(metodo: MetodoDeCosteo, grupos: MovimientoDeCosto[][], i: number): void {
    const movimientos = grupos[i]!;
    const apertura = i > 0 ? this.pasarA(metodo) : null;
    if (apertura) this.registrarApertura(apertura);
    const comoEnEsteTramo = (lista: MovimientoDeCosto[]) =>
      apertura ? lista.map((m) => this.apuntarALaApertura(m)) : this.conAliasDePeps(metodo, lista);
    const posteriores = comoEnEsteTramo(grupos.slice(i + 1).flatMap((g) => g.filter((m) => m.devolucion?.sinFactura)));
    if (metodo === 'peps') this.correrPeps(comoEnEsteTramo(movimientos), posteriores);
    else this.correrPromedio(comoEnEsteTramo(movimientos), posteriores);
    this.entradasVistas.push(...movimientos.filter((m) => m.tipo === 'entrada'));
  }

  /** Convierte la existencia al método nuevo; devuelve la capa de apertura si hubo (promedio a PEPS). */
  private pasarA(metodo: MetodoDeCosteo): Capa | null {
    if (metodo === 'promedio_ponderado') {
      this.promedio = { ...saldoDeCapas(this.vivas), factores: this.factoresDeLasCapas() };
      this.terminadas.push(...this.vivas.map(quedaEnCero));
      this.vivas = [];
      return null;
    }
    const { cantidad, valor } = this.promedio;
    if (cantidad === 0n) return null;
    const entrada = this.ultimaEntradaSinCapa();
    const apertura: Capa = {
      id: entrada.id,
      fecha: entrada.fecha,
      secuencia: entrada.secuencia,
      cantidadInicial: cantidad,
      cantidadRestante: cantidad,
      valorRestante: valor,
    };
    this.vivas = [apertura];
    return apertura;
  }

  /** Factor de cada capa viva: lo que le queda entre lo que entró (0 si se agotó); se suma a los que ya se llevaban. */
  private factoresDeLasCapas(): Map<string, Factor> {
    const factores = new Map(this.promedio.factores ?? []);
    for (const c of this.vivas) factores.set(c.id, factorDeCapa(c));
    return factores;
  }

  /** En promedio, lo que apuntaba a una entrada anterior a una apertura PEPS sigue apuntando a esa apertura. */
  private conAliasDePeps(metodo: MetodoDeCosteo, movimientos: MovimientoDeCosto[]): MovimientoDeCosto[] {
    if (metodo === 'peps' || this.aperturaDe.size === 0) return movimientos;
    return movimientos.map((m) => this.redirigir(m, (id) => this.aperturaDe.get(id) ?? id));
  }

  private ultimaEntradaSinCapa(): MovimientoDeCosto {
    const usadas = new Set(this.terminadas.map((c) => c.id));
    const entrada = [...this.entradasVistas].reverse().find((m) => !usadas.has(m.id));
    if (!entrada) throw new Error('La existencia que pasa a PEPS no tiene ninguna entrada que la respalde.');
    return entrada;
  }

  /** Una sola vez por apertura: si se repitiera por movimiento, el factor del reparto se multiplicaría de más. */
  private registrarApertura(apertura: Capa): void {
    const anteriores = this.entradasVistas.map((e) => e.id);
    const previas = anteriores.map((id) => this.trayectoriaAcumulada(id));
    for (const id of anteriores) this.factorPrevioDe.set(id, this.factorAcumulado(id));
    anteriores.forEach((id, i) => this.trayectoriaPreviaDe.set(id, previas[i]!));
    this.trayectorias.reiniciar(apertura.id);
    for (const id of anteriores) this.aperturaDe.set(id, apertura.id);
  }

  private trayectoriaAcumulada(id: string): readonly PuntoDeTrayectoria[] {
    const factorPrevio = this.factorPrevioDe.get(id);
    const trayectoriaPrevia = this.trayectoriaPreviaDe.get(id);
    return this.trayectorias.completa(this.aperturaDe.get(id) ?? id, {
      ...(factorPrevio ? { factorPrevio } : {}),
      ...(trayectoriaPrevia ? { trayectoriaPrevia } : {}),
    });
  }

  private apuntarALaApertura(m: MovimientoDeCosto): MovimientoDeCosto {
    return this.redirigir(m, (id) => this.aperturaDe.get(id) ?? id);
  }

  /** Lo que lleva la entrada del promedio: lo previo de aperturas anteriores por el factor de su capa vigente. */
  private factorAcumulado(id: string): Factor {
    const previo = this.factorPrevioDe.get(id) ?? UNO;
    const vigente = this.promedio.factores?.get(this.aperturaDe.get(id) ?? id) ?? UNO;
    return multiplicarFactores(previo, vigente);
  }

  private redirigir(m: MovimientoDeCosto, destino: (id: string) => string): MovimientoDeCosto {
    return {
      ...m,
      ...(m.capaId ? { capaId: destino(m.capaId) } : {}),
      ...(m.reparto ? { reparto: this.repartoRedirigido(m.reparto, destino) } : {}),
      ...(m.devolucion ? { devolucion: { ...m.devolucion, entradaId: destino(m.devolucion.entradaId) } } : {}),
    };
  }

  private repartoRedirigido(reparto: RepartoDeCosto, destino: (id: string) => string): RepartoDeCosto {
    const entradaId = destino(reparto.entradaId);
    const factorPrevio = this.factorPrevioDe.get(reparto.entradaId);
    const trayectoriaPrevia = this.trayectoriaPreviaDe.get(reparto.entradaId);
    const previo = factorPrevio ? { factorPrevio, trayectoriaPrevia: trayectoriaPrevia ?? [] } : {};
    return { ...reparto, entradaId, ...previo };
  }

  private correrPeps(movimientos: readonly MovimientoDeCosto[], posteriores: readonly MovimientoDeCosto[]): void {
    this.huboPeps = true;
    const { resultados, estado } = recalcularPeps(movimientos, this.vivas, {
      costos: this.costos,
      trayectorias: this.trayectorias,
      posteriores,
    });
    this.resultados.push(...resultados);
    this.vivas = estado;
  }

  private correrPromedio(movimientos: readonly MovimientoDeCosto[], posteriores: readonly MovimientoDeCosto[]): void {
    const { resultados, estado } = recalcularPromedio(movimientos, this.promedio, {
      entradasSeguidas: this.entradasSeguidas,
      costos: this.costos,
      trayectorias: this.trayectorias,
      posteriores,
    });
    this.resultados.push(...resultados);
    this.promedio = estado;
  }
}

/** Recorre todo el kardex del artículo con el método que regía en cada día (§3.3). */
export function recalcularPorTramos(
  movimientos: readonly MovimientoDeCosto[],
  tramos: readonly TramoDeMetodo[],
): RecorridoPorTramos {
  return new RecorredorPorTramos().recorrer(normalizarTramos(tramos), movimientos);
}
