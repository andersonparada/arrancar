import { asignarConTope } from '../../core/compartido/dominio/reparto-proporcional.js';

/** Lo que de un renglón de cosecha importa para repartir un monto entre varios. */
export interface RenglonParaRepartir {
  renglonId: string;
  articuloId: string;
  cantidadEnDiezmilesimas: number;
  valorDeReferenciaCentavos: number | null;
}

const suma = (valores: readonly number[]): number => valores.reduce((total, valor) => total + valor, 0);

/** Los índices de los renglones de cada artículo, en el orden en que aparecen. */
export function indicesPorArticulo(conjunto: readonly RenglonParaRepartir[]): number[][] {
  const grupos = new Map<string, number[]>();
  conjunto.forEach((renglon, indice) =>
    grupos.set(renglon.articuloId, [...(grupos.get(renglon.articuloId) ?? []), indice]),
  );
  return [...grupos.values()];
}

const deLosIndices = <T>(valores: readonly T[], indices: readonly number[]): T[] =>
  indices.map((indice) => valores[indice] as T);

interface Reparto {
  total: number;
  conjunto: readonly RenglonParaRepartir[];
  topes: readonly number[];
  grupos: readonly number[][];
}

function repartirEntreArticulos({ total, conjunto, topes, grupos }: Reparto) {
  const valores = conjunto.map((renglon) => renglon.valorDeReferenciaCentavos ?? 0);
  return asignarConTope(total, {
    pesos: grupos.map((indices) => suma(deLosIndices(valores, indices))),
    topes: grupos.map((indices) => suma(deLosIndices(topes, indices))),
    llaves: grupos.map((indices) => conjunto[indices[0] ?? 0]?.articuloId ?? ''),
  });
}

/**
 * Dos niveles (NIIF 13.10): entre artículos por la suma de cantidad × precio, y dentro de cada artículo por cantidad. El tope
 * de cada renglón se aplica uno por uno (NIIF Pymes 27.3: partida por partida o agrupando partidas similares): cuando un
 * renglón llega a su tope, el sobrante pasa a otros renglones del mismo artículo, así que sus unidades pueden quedar con
 * costos unitarios distintos y luego Inventarios promedia el costo al recibir. Con un solo artículo basta la cantidad.
 */
export function repartirEnDosNiveles(
  total: number,
  conjunto: readonly RenglonParaRepartir[],
  topes: readonly number[],
) {
  const cantidades = conjunto.map((renglon) => renglon.cantidadEnDiezmilesimas);
  const llaves = conjunto.map((renglon) => renglon.renglonId);
  const grupos = indicesPorArticulo(conjunto);
  const primero =
    grupos.length === 1 ? { partes: [total], sobrante: 0 } : repartirEntreArticulos({ total, conjunto, topes, grupos });
  const partes = conjunto.map(() => 0);
  let sobrante = primero.sobrante;
  grupos.forEach((indices, orden) => {
    const dentro = asignarConTope(primero.partes[orden] ?? 0, {
      pesos: deLosIndices(cantidades, indices),
      topes: deLosIndices(topes, indices),
      llaves: deLosIndices(llaves, indices),
    });
    indices.forEach((indice, lugar) => (partes[indice] = dentro.partes[lugar] ?? 0));
    sobrante += dentro.sobrante;
  });
  return { partes, sobrante };
}
