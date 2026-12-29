import type { Especie } from './especies.js';
import { LoteSinPonedoras } from './errores-de-registro-diario.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import { saldoAl } from './saldo-diario.js';
import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';

/** Las categorías de aves a las que se les anotan huevos. */
export const CATEGORIAS_PONEDORAS = ['polla', 'gallina', 'otra_ave'] as const;

const sumaDe = (libro: readonly PropiedadesDeMovimiento[], fecha: string, categorias: readonly string[]) =>
  categorias.reduce((total, categoria) => total + saldoAl(libro, fecha, categoria), 0);

/** Si ese día hubo ponedoras: al cierre del anterior o al cierre del mismo (pudo recoger antes de que salieran). */
function habiaPonedoras(libro: readonly PropiedadesDeMovimiento[], fecha: string): boolean {
  return [sumarDias(fecha, -1), fecha].some((dia) => sumaDe(libro, dia, CATEGORIAS_PONEDORAS) > 0);
}

/**
 * Los huevos solo se anotan en un lote de aves con ponedoras. `libro` son sus movimientos vigentes.
 * @throws LoteSinPonedoras si no es de aves o ese día no las tenía.
 */
export function exigirPonedoras(
  { especie, libro }: { especie: Especie; libro: readonly PropiedadesDeMovimiento[] },
  fecha: string,
): void {
  if (especie !== 'ave') throw new LoteSinPonedoras('Los huevos solo se anotan en lotes de aves.', { pollitas: 0 });
  if (habiaPonedoras(libro, fecha)) return;
  const pollitas = sumaDe(libro, fecha, ['pollita']);
  const mensaje =
    pollitas > 0
      ? `El lote solo tiene pollitas. Si ya están poniendo, pase las ${pollitas} pollitas a gallinas.`
      : 'El lote no tenía aves que pongan ese día. Anote primero cuántas aves entraron.';
  throw new LoteSinPonedoras(mensaje, { pollitas });
}

/**
 * Al quitar filas del libro, ningún día con huevos anotados puede quedarse sin las ponedoras que tenía.
 * @throws LoteSinPonedoras con el primer día que se quedaría sin ellas.
 */
export function exigirPonedorasEnLosDiasConHuevos(
  { antes, despues }: { antes: readonly PropiedadesDeMovimiento[]; despues: readonly PropiedadesDeMovimiento[] },
  fechasConHuevos: readonly string[],
): void {
  const fecha = fechasConHuevos.find((dia) => habiaPonedoras(antes, dia) && !habiaPonedoras(despues, dia));
  if (!fecha) return;
  const dia = fecha.split('-').reverse().join('/');
  throw new LoteSinPonedoras(
    `Hay huevos anotados el ${dia} y sin esas aves el lote no tendría quién los pusiera. Anule primero esas anotaciones.`,
    { pollitas: 0 },
  );
}
