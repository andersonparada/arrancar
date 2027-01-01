import type { MovimientoDeCosto, ResultadoDeMovimiento } from './tipos.js';

type Resultados = ReadonlyMap<string, ResultadoDeMovimiento>;

/** Lo que lleva hoy cada salida: su costo, lo que le tocó de los repartos y lo que ya volvió por devoluciones. */
function netoPorSalida(historia: readonly MovimientoDeCosto[], resultados: Resultados): Map<string, bigint> {
  const neto = new Map<string, bigint>();
  const sumar = (id: string, monto: bigint) => neto.set(id, (neto.get(id) ?? 0n) + monto);
  for (const m of historia) {
    const resultado = resultados.get(m.id);
    if (!resultado) continue;
    for (const { salidaId, monto } of resultado.porSalida ?? []) sumar(salidaId, monto);
    if (m.correccion) continue;
    if (m.tipo === 'salida') sumar(m.id, resultado.costo + resultado.aResultados);
    if (m.devolucionDeVenta) sumar(m.devolucionDeVenta.salidaId, -resultado.costo);
  }
  return neto;
}

/**
 * A cada salida ya hecha, su costo como si el lote se hubiera anotado bien menos el que ya tiene (también lo puesto por
 * correcciones y repartos anteriores). `historia` es la anterior a la corrección, sin las correcciones ya plegadas.
 */
export function diferenciasPorSalida(
  historia: readonly MovimientoDeCosto[],
  datos: { calculados: Resultados; corregido: Resultados },
): { salidaId: string; monto: bigint }[] {
  // Los renglones de correcciones anteriores ya no están en la historia, pero lo que pusieron a cada salida sí cuenta.
  const deLaHistoria = new Set(historia.map((m) => m.id));
  const anteriores = [...datos.calculados.values()].filter((r) => !deLaHistoria.has(r.id));
  const ahora = netoPorSalida(historia, datos.calculados);
  for (const { porSalida = [] } of anteriores) {
    for (const { salidaId, monto } of porSalida) ahora.set(salidaId, (ahora.get(salidaId) ?? 0n) + monto);
  }
  return [...netoPorSalida(historia, datos.corregido)].flatMap(([salidaId, corregido]) => {
    const monto = corregido - (ahora.get(salidaId) ?? 0n);
    return monto === 0n ? [] : [{ salidaId, monto }];
  });
}
