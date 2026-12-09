import type { Animal, FiltrosDeAnimales, Propiedad } from '../../servicios/animales.api';
import type { Especie } from '../especies';

/** Lo que el operador eligió para ver el hato; lo no elegido es `null`. */
export interface FiltrosDelHato {
  texto: string;
  localidadId: string | null;
  parcelaId: string | null;
  especie: Especie | null;
  categoria: string | null;
  propiedad: Propiedad | null;
}

/** Cuántos animales trae cada petición; si llegan todos, se ofrece «Ver más». */
export const ANIMALES_POR_PAGINA = 100;

export const filtrosVacios = (): FiltrosDelHato => ({
  texto: '',
  localidadId: null,
  parcelaId: null,
  especie: null,
  categoria: null,
  propiedad: null,
});

const omitirNulo = <T>(valor: T | null): T | undefined => valor ?? undefined;

/** Lo que se pide al servidor: solo lo que se eligió, y el potrero solo si se eligió una finca. */
export function consultaDelHato(filtros: FiltrosDelHato, desplazamiento = 0): FiltrosDeAnimales {
  return {
    texto: filtros.texto.trim() || undefined,
    localidadId: omitirNulo(filtros.localidadId),
    parcelaId: filtros.localidadId ? omitirNulo(filtros.parcelaId) : undefined,
    especie: omitirNulo(filtros.especie),
    categoria: omitirNulo(filtros.categoria),
    propiedad: omitirNulo(filtros.propiedad),
    limite: ANIMALES_POR_PAGINA,
    desplazamiento: desplazamiento || undefined,
  };
}

/** Si hay algo elegido o escrito (para ofrecer «Quitar filtros» y explicar un resultado vacío). */
export const hayFiltros = (filtros: FiltrosDelHato): boolean =>
  filtros.texto.trim() !== '' || Object.values({ ...filtros, texto: null }).some((valor) => valor !== null);

/**
 * Lo que se pide para los contadores: los mismos filtros del hato salvo la categoría (para que tocar una
 * categoría no deje a las demás en cero) y sin paginar, porque cuentan todo el hato.
 */
export function consultaDeContadores(filtros: FiltrosDelHato): FiltrosDeAnimales {
  const {
    limite: _limite,
    desplazamiento: _desplazamiento,
    ...consulta
  } = consultaDelHato({
    ...filtros,
    categoria: null,
  });
  return consulta;
}

/** Cómo se llama el animal en una lista: su arete, o su nombre si no tiene, o que le falta el arete. */
export const tituloDeAnimal = (animal: Pick<Animal, 'arete' | 'nombre'>): string =>
  animal.arete || animal.nombre || 'Sin arete';

/** Las marcas que se ven junto al título: lo que el operador debe notar sin abrir la ficha. */
export function etiquetasDeAnimal(animal: Animal): string[] {
  const etiquetas: string[] = [];
  if (animal.arete === null) etiquetas.push('Sin arete');
  if (animal.propiedad === 'de_tercero') etiquetas.push('Ajeno');
  if (animal.propiedad === 'en_sociedad') etiquetas.push('En sociedad');
  return etiquetas;
}

/** El resumen de cuántas cabezas se ven: «1 cabeza», «23 cabezas» o «100 o más cabezas». */
export function resumenDeCabezas(cantidad: number, hayMas: boolean): string {
  if (hayMas) return `${cantidad} o más cabezas`;
  return cantidad === 1 ? '1 cabeza' : `${cantidad} cabezas`;
}
