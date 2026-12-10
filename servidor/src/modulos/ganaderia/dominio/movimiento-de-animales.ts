import { CambioSinEfecto, FechaAnteriorALaVigente } from './errores-de-animales.js';
import { AnimalDadoDeBaja } from './errores-de-lotes.js';
import { AnimalesDeVariasFincas, TrasladoSinAnimales } from './errores-de-traslados.js';
import type { Especie } from './especies.js';

/** Un animal tal como lo necesita quien lo traslada: dónde está, desde cuándo y en qué lote. */
export interface AnimalParaMover {
  id: string;
  arete: string | null;
  especie: Especie;
  categoria: string;
  estado: 'en_hato' | 'dado_de_baja';
  localidadId: string;
  parcelaId: string | null;
  loteId: string | null;
  /** Desde cuándo está en su ubicación de hoy. */
  desdeEnUbicacion: string;
  /** Desde cuándo está en su lote de hoy, si está en alguno. */
  desdeEnLote: string | null;
}

const nombreDe = (animal: AnimalParaMover) => animal.arete ?? 'sin arete';

/**
 * Los animales de un traslado salen de una sola finca, siguen en el hato y se mueven después de haber llegado a su
 * ubicación de hoy (las ubicaciones de un animal no se traslapan).
 * @throws TrasladoSinAnimales, AnimalDadoDeBaja, AnimalesDeVariasFincas o FechaAnteriorALaVigente si no cumplen.
 * @returns La finca de origen.
 */
export function exigirQuePuedanMoverse(animales: readonly AnimalParaMover[], fecha: string): string {
  const [primero] = animales;
  if (!primero) throw new TrasladoSinAnimales('No hay animales que trasladar.');
  for (const animal of animales) {
    if (animal.estado !== 'en_hato') throw new AnimalDadoDeBaja(`El animal ${nombreDe(animal)} ya salió del hato.`);
    if (animal.localidadId !== primero.localidadId)
      throw new AnimalesDeVariasFincas('Los animales de un traslado deben salir de una misma finca.');
    if (fecha <= animal.desdeEnUbicacion)
      throw new FechaAnteriorALaVigente(
        `La fecha debe ser posterior al ${animal.desdeEnUbicacion}, cuando el animal ${nombreDe(animal)} llegó a donde está.`,
      );
  }
  return primero.localidadId;
}

/**
 * Al cambiar de finca, los animales que están en un lote salen de él (o viajan con él): la fecha debe ser posterior a su
 * entrada al lote, y el lote que viaja completo no puede haber empezado después.
 * @throws FechaAnteriorALaVigente si la fecha contradice la historia del lote.
 */
export function exigirFechaCompatibleConLosLotes(
  animales: readonly AnimalParaMover[],
  datos: { fecha: string; inicioDelLote: string | null },
): void {
  const { fecha, inicioDelLote } = datos;
  if (inicioDelLote !== null && fecha < inicioDelLote)
    throw new FechaAnteriorALaVigente(`La fecha no puede ser anterior al ${inicioDelLote}, cuando empezó el lote.`);
  for (const animal of animales) {
    if (animal.desdeEnLote !== null && fecha <= animal.desdeEnLote)
      throw new FechaAnteriorALaVigente(
        `La fecha debe ser posterior al ${animal.desdeEnLote}, cuando el animal ${nombreDe(animal)} entró a su lote.`,
      );
  }
}

/** Un traslado dentro de la finca debe cambiar el potrero de todos los animales. @throws CambioSinEfecto si no. */
export function exigirQueCambienDePotrero(animales: readonly AnimalParaMover[], parcelaDeDestinoId: string): void {
  const quieto = animales.find((animal) => animal.parcelaId === parcelaDeDestinoId);
  if (quieto) throw new CambioSinEfecto(`El animal ${nombreDe(quieto)} ya está en ese potrero.`);
}

/** El potrero de origen, solo si todos los animales salen del mismo. */
export function potreroComunDeOrigen(animales: readonly AnimalParaMover[]): string | null {
  const [primero] = animales;
  if (!primero || primero.parcelaId === null) return null;
  return animales.every((animal) => animal.parcelaId === primero.parcelaId) ? primero.parcelaId : null;
}
