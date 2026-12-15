import type { Propiedad } from '../../servicios/animales.api';
import type { DatosDeLineaDeConteo } from '../../servicios/conteos.api';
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

/** Convierte los animales vistos en lo contado por corte: toda la finca o por potrero, por nombre de categoría. */
export function lineasDeLosVistos(vistos: readonly AnimalVisto[], porPotrero: boolean): DatosDeLineaDeConteo[] {
  const cortes = new Map<string, DatosDeLineaDeConteo>();
  for (const animal of vistos) {
    const parcelaId = porPotrero ? animal.parcelaId : null;
    const llave = [parcelaId, animal.especie, animal.categoria, animal.propiedad].join('|');
    const corte = cortes.get(llave);
    if (corte) corte.cabezasContadas += 1;
    else
      cortes.set(llave, {
        parcelaId,
        especie: animal.especie,
        categoria: animal.categoria,
        propiedad: animal.propiedad,
        cabezasContadas: 1,
      });
  }
  return [...cortes.values()].sort(
    (a, b) =>
      a.especie.localeCompare(b.especie) ||
      nombreDeCategoria(a.categoria).localeCompare(nombreDeCategoria(b.categoria), 'es'),
  );
}

/**
 * Si lo visto en esta sesión alcanza para armar las cuentas: solo cuando el servidor no tiene animales anotados de
 * antes (si los hubiera, esta sesión no sabe cuáles son ni de qué categoría).
 */
export const sePuedenArmarLasCuentas = (vistosEnLaSesion: number, anotadosEnElServidor: number): boolean =>
  vistosEnLaSesion > 0 && vistosEnLaSesion === anotadosEnElServidor;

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
