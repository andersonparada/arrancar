/**
 * La historia de una línea de compra con partida propia: lo que sus salidas de la puente y sus vueltas movieron en
 * resultados y en ajustes de ejercicios anteriores (CT-ORI-g). No se reconoce por la cuenta: se vuelve a repartir cada
 * salida con lo que había antes de ella. Los montos van en centavos y con signo: positivo = Debe.
 */

export interface MovimientoDeLaLinea {
  /** El descarte o el costo raíz: empareja cada vuelta con su salida. */
  clave: string;
  tipo: 'salida' | 'vuelta';
  /** El ejercicio real de su partida. */
  ejercicio: number;
  montoCentavos: number;
  /** Fue a `apertura_por_regularizar`: no cuenta para la historia. */
  transitoria: boolean;
}

export interface CompraDeLaLinea {
  /** El ejercicio de su partida; en una nota, el menor entre ese y el de la factura que corrige. */
  ejercicio: number;
  esNota: boolean;
}

export interface Reparto {
  /** Lo que fue a resultados (gasto u otros ingresos). */
  resultados: number;
  ajustes: number;
}

interface Asiento extends Reparto {
  ejercicio: number;
}

/** Cuánto de una salida va al gasto, a ajustes o a otros ingresos, dado lo que la línea ya movió. */
export class HistoriaDeLaLinea {
  private readonly asientos: Asiento[] = [];
  private readonly salidas = new Map<string, Asiento>();

  constructor(private readonly compra: CompraDeLaLinea) {}

  static de(compra: CompraDeLaLinea, movimientos: readonly MovimientoDeLaLinea[]): HistoriaDeLaLinea {
    const historia = new HistoriaDeLaLinea(compra);
    for (const movimiento of movimientos) historia.anotar(movimiento);
    return historia;
  }

  /** El reparto de una salida de `montoCentavos` que queda en `ejercicio`, con signo. */
  repartir({ ejercicio, montoCentavos }: { ejercicio: number; montoCentavos: number }): Reparto {
    const signo = this.compra.esNota ? -1 : 1;
    if (this.compra.ejercicio >= ejercicio) return { resultados: signo * montoCentavos, ajustes: 0 };
    if (this.compra.esNota) {
      const ajustes = Math.min(montoCentavos, Math.max(this.saldoDeAjustes(), 0));
      return { resultados: -(montoCentavos - ajustes), ajustes: -ajustes };
    }
    const resultados = Math.min(montoCentavos, Math.max(this.porCompensar(ejercicio), 0));
    return { resultados, ajustes: montoCentavos - resultados };
  }

  /** Lo que la salida con esa clave movió; `null` si no tiene partida o fue a la transitoria. */
  salida(clave: string): (Reparto & { ejercicio: number }) | null {
    return this.salidas.get(clave) ?? null;
  }

  anotar(movimiento: MovimientoDeLaLinea): void {
    if (movimiento.tipo === 'salida') this.anotarSalida(movimiento);
    else this.anotarVuelta(movimiento);
  }

  private anotarSalida({ clave, ejercicio, montoCentavos, transitoria }: MovimientoDeLaLinea): void {
    if (transitoria) return;
    const asiento = { ejercicio, ...this.repartir({ ejercicio, montoCentavos }) };
    this.salidas.set(clave, asiento);
    this.asientos.push(asiento);
  }

  /** En el mismo ejercicio es el reverso exacto; en otro, el gasto pasa a otros ingresos y el ingreso, a ajustes. */
  private anotarVuelta({ clave, ejercicio }: MovimientoDeLaLinea): void {
    const salida = this.salidas.get(clave);
    if (!salida) return;
    const aAjustes = ejercicio !== salida.ejercicio && salida.resultados < 0;
    this.asientos.push({
      ejercicio,
      resultados: aAjustes ? 0 : -salida.resultados,
      ajustes: -salida.ajustes - (aAjustes ? salida.resultados : 0),
    });
  }

  /** Lo que las vueltas abonaron a resultados en el ejercicio, menos lo que sus salidas le cargaron. */
  private porCompensar(ejercicio: number): number {
    return -this.asientos.filter((a) => a.ejercicio === ejercicio).reduce((suma, a) => suma + a.resultados, 0);
  }

  private saldoDeAjustes(): number {
    return this.asientos.reduce((suma, a) => suma + a.ajustes, 0);
  }
}
