import { proporcion } from './escalas.js';
import { multiplicarFactores, sinLoDevuelto } from './factores.js';
import type { Factor, PorSalidaDelReparto, PuntoDeTrayectoria, RepartoDeCosto } from './tipos.js';

/** La fracción de cada entrada que queda en existencia después de cada salida (§CT-INV-b.4). */
export class Trayectorias {
  private readonly puntos = new Map<string, PuntoDeTrayectoria[]>();

  copia(): Trayectorias {
    const copia = new Trayectorias();
    for (const [id, puntos] of this.puntos) copia.puntos.set(id, [...puntos]);
    return copia;
  }

  anotar(entradaId: string, punto: PuntoDeTrayectoria): void {
    const lista = this.puntos.get(entradaId);
    if (lista) lista.push(punto);
    else this.puntos.set(entradaId, [punto]);
  }

  /** Lo devuelto antes de la factura no cuenta en lo que ya se había ido con cada salida anterior. */
  excluir(entradaId: string, cantidad: bigint, quedaban: bigint): void {
    const lista = this.puntos.get(entradaId);
    if (!lista) return;
    const nuevos = lista.map((p) => ({ ...p, factor: sinLoDevuelto(p.factor, cantidad, quedaban) }));
    this.puntos.set(entradaId, nuevos);
  }

  /** Una entrada (o una capa de apertura) empieza de nuevo con la fracción en 1. */
  reiniciar(entradaId: string): void {
    this.puntos.delete(entradaId);
  }

  de(entradaId: string): readonly PuntoDeTrayectoria[] {
    return this.puntos.get(entradaId) ?? [];
  }

  /** Lo que lleva una entrada desde que se registró, también si pasó a una capa de apertura. */
  completa(entradaId: string, reparto: Pick<RepartoDeCosto, 'factorPrevio' | 'trayectoriaPrevia'>) {
    const { factorPrevio, trayectoriaPrevia = [] } = reparto;
    const propios = this.de(entradaId);
    if (!factorPrevio) return [...trayectoriaPrevia, ...propios];
    const acumulados = propios.map((p) => ({ ...p, factor: multiplicarFactores(factorPrevio, p.factor) }));
    return [...trayectoriaPrevia, ...acumulados];
  }
}

const restante = (parte: bigint, { numerador, denominador }: Factor): bigint =>
  numerador <= 0n ? 0n : proporcion(parte, numerador, denominador);

/**
 * Qué parte de un reparto se llevó cada salida: la diferencia de los acumulados redondeados, así la suma es exacta y el
 * redondeo de cada una es de un centavo como mucho.
 */
export function repartirPorSalida(parte: bigint, puntos: readonly PuntoDeTrayectoria[]): PorSalidaDelReparto[] {
  const porSalida: PorSalidaDelReparto[] = [];
  let antes = parte;
  for (const { salidaId, factor } of puntos) {
    const despues = restante(parte, factor);
    if (antes !== despues) porSalida.push({ salidaId, monto: antes - despues });
    antes = despues;
  }
  return porSalida;
}
