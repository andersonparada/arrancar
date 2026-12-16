import type { Propiedad } from '../../servicios/animales.api';
import type { CorteDelSistema, DatosDeLineaDeConteo } from '../../servicios/conteos.api';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import type { Especie } from '../especies';

/** Lo que la Manga de conteo recuerda de cada animal visto: lo necesario para nombrarlo y para agruparlo. */
export interface AnimalVisto {
  id: string;
  arete: string | null;
  diio: string | null;
  nombre: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  parcelaId: string | null;
}

/**
 * Convierte los animales vistos en lo contado por corte: toda la finca o por potrero, por nombre de categoría. Por
 * potrero, los potreros donde el sistema tiene hato y no se vio ningún animal entran en 0: sin esa línea el conteo los
 * dejaría fuera y un potrero entero que desapareció no se notaría.
 */
export function lineasDeLosVistos(
  vistos: readonly AnimalVisto[],
  porPotrero: boolean,
  cortesDelSistema: readonly CorteDelSistema[] = [],
): DatosDeLineaDeConteo[] {
  const cortes = new Map<string, DatosDeLineaDeConteo>();
  for (const animal of vistosParaContar(vistos, porPotrero)) {
    const parcelaId = porPotrero ? animal.parcelaId : null;
    const llave = [parcelaId, animal.especie, animal.categoria, animal.propiedad].join('|');
    const corte = cortes.get(llave);
    if (corte) corte.cabezasContadas += 1;
    else cortes.set(llave, { ...cortePorNombre(animal, parcelaId), cabezasContadas: 1 });
  }
  if (porPotrero) agregarPotrerosSinVer(cortes, cortesDelSistema);
  return [...cortes.values()].sort(
    (a, b) =>
      a.especie.localeCompare(b.especie) ||
      nombreDeCategoria(a.categoria).localeCompare(nombreDeCategoria(b.categoria), 'es'),
  );
}

/** Por potrero, un animal sin potrero no entra: mezclarlo con los demás haría rechazar el conteo (es todo finca o todo potrero). */
const vistosParaContar = (vistos: readonly AnimalVisto[], porPotrero: boolean): readonly AnimalVisto[] =>
  porPotrero ? vistos.filter((animal) => animal.parcelaId !== null) : vistos;

/** Los animales vistos que quedan fuera de un conteo por potrero por no tener potrero (para avisarlo con sus aretes). */
export const vistosSinPotrero = (vistos: readonly AnimalVisto[], porPotrero: boolean): AnimalVisto[] =>
  porPotrero ? vistos.filter((animal) => animal.parcelaId === null) : [];

/** Cómo se nombra un animal visto en los avisos: su arete, su DIIO o su nombre. */
export const rotuloDelVisto = (animal: AnimalVisto): string =>
  animal.arete ?? animal.diio ?? animal.nombre ?? 'Sin arete';

const cortePorNombre = (corte: CorteDelSistema | AnimalVisto, parcelaId: string | null) => ({
  parcelaId,
  especie: corte.especie,
  categoria: corte.categoria,
  propiedad: corte.propiedad,
});

/** Una línea en 0 por cada potrero con hato en el sistema donde no se vio ningún animal. */
function agregarPotrerosSinVer(
  lineas: Map<string, DatosDeLineaDeConteo>,
  cortesDelSistema: readonly CorteDelSistema[],
) {
  const vistos = new Set([...lineas.values()].map((linea) => linea.parcelaId));
  for (const corte of cortesDelSistema) {
    if (corte.parcelaId === null || vistos.has(corte.parcelaId)) continue;
    const llave = [corte.parcelaId, corte.especie, corte.categoria, corte.propiedad].join('|');
    lineas.set(llave, { ...cortePorNombre(corte, corte.parcelaId), cabezasContadas: 0 });
  }
}

/** Los potreros que quedarían en 0 por no haberse visto ningún animal (para avisarlo en pantalla). */
export const potrerosSinVer = (lineas: readonly DatosDeLineaDeConteo[]): string[] => [
  ...new Set(lineas.filter((l) => l.parcelaId && l.cabezasContadas === 0).map((l) => l.parcelaId as string)),
];

/**
 * Si lo que la pantalla conoce de los animales vistos alcanza para armar las cuentas: cuando son todos los que el
 * servidor tiene anotados (el servidor devuelve los vistos con su categoría; faltaría alguno solo si no estaba en el
 * hato de la finca el día del conteo).
 */
export const sePuedenArmarLasCuentas = (vistosConocidos: number, anotadosEnElServidor: number): boolean =>
  vistosConocidos > 0 && vistosConocidos === anotadosEnElServidor;

/** Lo que dice la Manga tras anotar un animal: si ya estaba anotado, que no se cuenta dos veces. */
export const avisoDeAnotado = (rotulo: string, yaEstaba: boolean, total: number): string =>
  yaEstaba ? `${rotulo} ya estaba contado: no se cuenta dos veces.` : `${rotulo} contado. Van ${total}.`;

const normalizar = (texto: string | null): string => (texto ?? '').trim().toLowerCase();

/**
 * El animal cuyo arete o DIIO es exactamente lo escrito. En un conteo no se adivina: con un parecido o con varios, el
 * operador toca el que corresponde (contar el animal equivocado cuadra mal el hato).
 */
export function animalExacto<T extends { arete: string | null; diio: string | null }>(
  candidatos: readonly T[],
  texto: string,
): T | null {
  const buscado = normalizar(texto);
  if (!buscado) return null;
  const iguales = candidatos.filter((c) => normalizar(c.arete) === buscado || normalizar(c.diio) === buscado);
  return iguales.length === 1 ? (iguales[0] ?? null) : null;
}
