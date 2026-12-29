import { CapaNoDisponible, ExistenciaNegativa } from './errores.js';
import { valorDe } from './escalas.js';
import { compararCapas } from './orden.js';
import type { Trayectorias } from './trayectorias.js';
import type { Capa, ConsumoDeCapa, Factor, MovimientoDeCosto } from './tipos.js';

/** La fracción de una capa que sigue en existencia, sin contar lo devuelto antes de su factura. */
export function factorDeCapa({ cantidadRestante, cantidadInicial, devueltaSinFactura = 0n }: Capa): Factor {
  const compradas = cantidadInicial - devueltaSinFactura;
  if (compradas <= 0n) return { numerador: 0n, denominador: 1n };
  return { numerador: cantidadRestante, denominador: compradas };
}

/** Anota lo que queda de cada capa de la que salió algo. */
export function anotarSalida(
  paso: { readonly capas: readonly Capa[]; readonly consumos: readonly ConsumoDeCapa[] },
  m: MovimientoDeCosto,
  trayectorias: Trayectorias,
): void {
  const { devolucion } = m;
  if (devolucion?.sinFactura) trayectorias.excluir(devolucion.entradaId, m.cantidad, devolucion.sinFactura.quedaban);
  for (const { capaId } of paso.consumos) {
    const capa = paso.capas.find((c) => c.id === capaId)!;
    trayectorias.anotar(capaId, { salidaId: m.id, factor: factorDeCapa(capa) });
  }
}

export interface SalidaPorDevolucion {
  readonly capas: Capa[];
  readonly consumos: ConsumoDeCapa[];
  readonly costo: bigint;
  /** Valor que quedó en capas sin existencia: sale del artículo y va a resultados (VC-1). */
  readonly aResultados: bigint;
}

function tomar(capa: Capa, pedido: bigint, costoUnitario: bigint) {
  const cantidad = pedido < capa.cantidadRestante ? pedido : capa.cantidadRestante;
  const aCosto = valorDe(costoUnitario, cantidad);
  const valor = aCosto < capa.valorRestante ? aCosto : capa.valorRestante;
  const agota = cantidad === capa.cantidadRestante;
  const residuo = agota ? capa.valorRestante - valor : 0n;
  const nueva = {
    ...capa,
    cantidadRestante: capa.cantidadRestante - cantidad,
    valorRestante: agota ? 0n : capa.valorRestante - valor,
  };
  return { nueva, consumo: { capaId: capa.id, cantidad, valor }, residuo };
}

/** Lo devuelto antes de la factura deja de contar en lo que de su capa se compra. */
function anotarLoDevuelto(cambios: Map<string, Capa>, propia: Capa, m: MovimientoDeCosto): void {
  if (!m.devolucion?.sinFactura) return;
  const capa = cambios.get(propia.id) ?? propia;
  cambios.set(capa.id, { ...capa, devueltaSinFactura: (capa.devueltaSinFactura ?? 0n) + m.cantidad });
}

/**
 * Devolución a proveedor con PEPS (§7.4): rebaja **su propia capa** y, si no alcanza, lo que falta sale de las
 * capas siguientes, todo al costo unitario de la entrada devuelta. No toca la capa más antigua por defecto.
 */
export function consumirParaDevolucion(capas: readonly Capa[], m: MovimientoDeCosto): SalidaPorDevolucion {
  if (!m.devolucion) throw new CapaNoDisponible(undefined);
  const propia = capas.find((c) => c.id === m.devolucion?.entradaId);
  if (!propia) throw new CapaNoDisponible(m.devolucion.entradaId);
  const orden = [propia, ...[...capas].sort(compararCapas).filter((c) => c !== propia)];
  const cambios = new Map<string, Capa>();
  const consumos: ConsumoDeCapa[] = [];
  let pendiente = m.cantidad;
  let residuos = 0n;
  for (const capa of orden) {
    if (pendiente === 0n) break;
    if (capa.cantidadRestante === 0n) continue;
    const paso = tomar(capa, pendiente, m.devolucion.costoUnitario);
    cambios.set(capa.id, paso.nueva);
    consumos.push(paso.consumo);
    pendiente -= paso.consumo.cantidad;
    residuos += paso.residuo;
  }
  if (pendiente > 0n) throw new ExistenciaNegativa(m.fecha, pendiente, { movimientoId: m.id });
  const costo = consumos.reduce((suma, c) => suma + c.valor, 0n);
  anotarLoDevuelto(cambios, propia, m);
  return { capas: capas.map((c) => cambios.get(c.id) ?? c), consumos, costo, aResultados: residuos };
}

/**
 * Las capas como si esas devoluciones ya hubieran salido (las de entradas que todavía no entran no cuentan). Anota en
 * `trayectorias`, que debe ser una copia.
 */
export function capasSinLoPorDevolver(
  capas: readonly Capa[],
  porDevolver: readonly MovimientoDeCosto[],
  trayectorias: Trayectorias,
): readonly Capa[] {
  let quedan = capas;
  for (const d of porDevolver) {
    if (!quedan.some((c) => c.id === d.devolucion!.entradaId)) continue;
    const existencia = quedan.reduce((suma, c) => suma + c.cantidadRestante, 0n);
    const paso = consumirParaDevolucion(quedan, { ...d, cantidad: d.cantidad < existencia ? d.cantidad : existencia });
    anotarSalida(paso, d, trayectorias);
    quedan = paso.capas;
  }
  return quedan;
}
