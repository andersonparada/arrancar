import type { TipoDeInventario } from '../tipos-de-inventario.js';
import type { MovimientoDelKardex } from './movimientos-del-kardex.js';
import type { ResultadoDeMovimiento } from './tipos.js';

/** La existencia que cruzó de un tipo de inventario a otro y lo que cambió con esta operación. */
export interface ArrastreEntreTipos {
  deTipo: TipoDeInventario;
  aTipo: TipoDeInventario;
  /** La del primer movimiento del tipo nuevo. */
  fecha: string;
  diferenciaCentavos: number;
}

type Frontera = Omit<ArrastreEntreTipos, 'diferenciaCentavos'>;

const enOrdenDeKardex = (uno: MovimientoDelKardex, otro: MovimientoDelKardex): number =>
  uno.fecha.localeCompare(otro.fecha) || uno.secuencia - otro.secuencia;

/**
 * El valor que cruza cada frontera: el saldo que había justo antes del primer movimiento con existencia de otro tipo.
 * Las fronteras del mismo par y la misma fecha se suman.
 */
function fronteras(
  movimientos: readonly MovimientoDelKardex[],
  saldoDe: (movimiento: MovimientoDelKardex) => bigint,
): Map<string, { frontera: Frontera; valor: bigint }> {
  const halladas = new Map<string, { frontera: Frontera; valor: bigint }>();
  let tipo: TipoDeInventario | undefined;
  let saldo = 0n;
  for (const movimiento of [...movimientos].sort(enOrdenDeKardex)) {
    const nuevo = movimiento.cantidad === 0n ? undefined : movimiento.tipoDeInventario;
    if (nuevo && tipo && nuevo !== tipo)
      sumar(halladas, { deTipo: tipo, aTipo: nuevo, fecha: movimiento.fecha }, saldo);
    tipo = nuevo ?? tipo;
    saldo = saldoDe(movimiento);
  }
  return halladas;
}

function sumar(halladas: Map<string, { frontera: Frontera; valor: bigint }>, frontera: Frontera, saldo: bigint): void {
  const clave = `${frontera.deTipo}|${frontera.aTipo}|${frontera.fecha}`;
  halladas.set(clave, { frontera, valor: (halladas.get(clave)?.valor ?? 0n) + saldo });
}

export interface KardexAntesYDespues {
  /** Los vigentes de ahora, con los saldos que tenían guardados. */
  guardados: readonly MovimientoDelKardex[];
  resultados: readonly ResultadoDeMovimiento[];
  nuevos: ReadonlySet<string>;
  /** Los que la operación acaba de quitar: antes estaban. */
  quitados: readonly MovimientoDelKardex[];
}

/** Lo que la operación cambió del valor que cruza cada frontera (§CT-INV-b.7). Una que desaparece cuenta como cero. */
export function arrastresDelRecorrido({ guardados, resultados, nuevos, quitados }: KardexAntesYDespues) {
  const saldos = new Map(resultados.map((r) => [r.id, r.saldoValor]));
  const antes = fronteras([...guardados.filter((m) => !nuevos.has(m.id)), ...quitados], (m) => m.saldoValor);
  const despues = fronteras(guardados, (m) => saldos.get(m.id) ?? m.saldoValor);
  const claves = new Set([...antes.keys(), ...despues.keys()]);
  return [...claves].flatMap((clave): ArrastreEntreTipos[] => {
    const diferencia = (despues.get(clave)?.valor ?? 0n) - (antes.get(clave)?.valor ?? 0n);
    if (diferencia === 0n) return [];
    const { frontera } = (despues.get(clave) ?? antes.get(clave))!;
    return [{ ...frontera, diferenciaCentavos: Number(diferencia) }];
  });
}
