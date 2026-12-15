import { TOPE_DE_REFERENCIAS } from './datos-de-concepto.js';
import { ConceptoInvalido, FormulaConCiclo } from './errores-de-concepto.js';

/** Una referencia: el concepto `concepto` usa a `base` como parte de su base de cálculo. */
export interface Referencia {
  concepto: string;
  base: string;
}

/** Lo que cambia: el concepto y las bases que va a tener. */
export interface BasesDeUnConcepto {
  conceptoId: string;
  basesIds: readonly string[];
}

function bases(referencias: readonly Referencia[]): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  for (const { concepto, base } of referencias) mapa.set(concepto, [...(mapa.get(concepto) ?? []), base]);
  return mapa;
}

/** ¿Desde alguna de `partida` se llega a `buscado` siguiendo las referencias? (recorrido sin recursión). */
function llegaA(grafo: Map<string, string[]>, partida: readonly string[], buscado: string): boolean {
  const pendientes = [...partida];
  const vistos = new Set<string>();
  for (let actual = pendientes.pop(); actual !== undefined; actual = pendientes.pop()) {
    if (actual === buscado) return true;
    if (vistos.has(actual)) continue;
    vistos.add(actual);
    pendientes.push(...(grafo.get(actual) ?? []));
  }
  return false;
}

/**
 * Revisa **todo el catálogo** de la empresa con las bases nuevas de un concepto: ningún concepto puede llegar a sí
 * mismo siguiendo sus bases (de ahí sale el orden de cálculo, así que un círculo no se puede calcular).
 * @param existentes las referencias que ya tiene la empresa (las del concepto que cambia se reemplazan).
 * @throws FormulaConCiclo si las bases cierran un círculo.
 * @throws ConceptoInvalido si la empresa pasa del tope de referencias.
 */
export function exigirSinCiclo(existentes: readonly Referencia[], cambio: BasesDeUnConcepto): void {
  const resto = existentes.filter(({ concepto }) => concepto !== cambio.conceptoId);
  const nuevas = cambio.basesIds.map((base) => ({ concepto: cambio.conceptoId, base }));
  if (resto.length + nuevas.length > TOPE_DE_REFERENCIAS) {
    throw new ConceptoInvalido(`Una empresa admite hasta ${TOPE_DE_REFERENCIAS} referencias entre conceptos.`);
  }
  if (llegaA(bases(resto), cambio.basesIds, cambio.conceptoId)) throw new FormulaConCiclo();
}
