/** Las líneas de la nota de una devolución, como las lleva la factura: el combo no va, van sus componentes. */
import type { FilaPorDevolver, LineaVendida } from './devolucion-de-venta.js';

export interface LineaDeNota {
  vendida: LineaVendida;
  /** En diezmilésimas de la unidad vendida. */
  cantidad: number;
  montoCentavos: number;
}

const cantidadDe = (filas: readonly FilaPorDevolver[], lineaId: string): number =>
  filas.filter((fila) => fila.lineaId === lineaId).reduce((suma, fila) => suma + fila.cantidad, 0);

/** El monto del combo entre sus componentes, en proporción a lo que valen; lo que sobra va al mayor. */
function repartir(montoCentavos: number, componentes: readonly LineaVendida[]): number[] {
  const total = componentes.reduce((suma, linea) => suma + linea.totalCentavos, 0);
  if (total <= 0) return componentes.map((_, indice) => (indice === 0 ? montoCentavos : 0));
  const partes = componentes.map((linea) => Math.floor((montoCentavos * linea.totalCentavos) / total));
  const sobra = montoCentavos - partes.reduce((suma, parte) => suma + parte, 0);
  const mayor = componentes.reduce(
    (indice, linea, i) => (linea.totalCentavos > componentes[indice]!.totalCentavos ? i : indice),
    0,
  );
  return partes.map((parte, indice) => (indice === mayor ? parte + sobra : parte));
}

export function lineasDeLaNota(
  vendidas: readonly LineaVendida[],
  filas: readonly FilaPorDevolver[],
): LineaDeNota[] {
  return filas
    .filter((fila) => fila.montoCentavos > 0)
    .flatMap((fila) => {
      const vendida = vendidas.find((linea) => linea.lineaId === fila.lineaId)!;
      const { montoCentavos } = fila;
      if (vendida.tipo !== 'combo') return [{ vendida, cantidad: cantidadDe(filas, fila.lineaId), montoCentavos }];
      const componentes = vendidas.filter((linea) => linea.lineaDeComboId === vendida.lineaId);
      const partes = repartir(montoCentavos, componentes);
      return componentes.map((componente, indice) => ({
        vendida: componente,
        cantidad: cantidadDe(filas, componente.lineaId),
        montoCentavos: partes[indice]!,
      }));
    })
    .filter((linea) => linea.montoCentavos > 0);
}
