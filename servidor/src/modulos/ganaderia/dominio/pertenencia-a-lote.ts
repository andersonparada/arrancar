import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { CambioSinEfecto, FechaAnteriorALaVigente } from './errores-de-animales.js';
import { AnimalDadoDeBaja, AnimalDeOtraFincaQueElLote } from './errores-de-lotes.js';
import type { Especie } from './especies.js';
import type { Lote } from './lote.js';

/** Un animal tal como lo necesita quien lo mete a un lote o lo saca. */
export interface AnimalParaLote {
  id: string;
  arete: string | null;
  especie: Especie;
  estado: 'en_hato' | 'dado_de_baja';
  localidadId: string;
  /** El lote en que está hoy, si está en alguno. */
  loteId: string | null;
  /** Desde cuándo está en ese lote. */
  desdeEnLote: string | null;
  /** Desde cuándo está en su finca de hoy (su ubicación vigente). */
  desdeEnUbicacion: string;
  fechaDeAlta: string;
}

/** Se quiere sacar de un lote a un animal que no está en él. */
export class AnimalNoEstaEnElLote extends DatoInvalido {
  readonly codigo = 'animal_no_esta_en_el_lote';
}

const nombreDe = (animal: AnimalParaLote) => animal.arete ?? 'sin arete';

/**
 * Cada animal que entra al lote está en el hato, es de la especie y de la finca del lote, no está ya en él y, si venía
 * de otro, la fecha es posterior a cuando entró allí. La fecha tampoco es anterior al alta del animal, a su llegada a la
 * finca ni al inicio del lote.
 * @throws LoteCerrado, EspecieDistintaDelLote, AnimalDadoDeBaja, AnimalDeOtraFincaQueElLote, CambioSinEfecto,
 *   FechaAnteriorALaVigente si alguno no cumple.
 */
export function exigirQuePuedanEntrar(lote: Lote, animales: readonly AnimalParaLote[], fecha: string): void {
  const { id, localidadId, fechaDeInicio: inicioDelLote } = lote.instantanea();
  lote.exigirAbierto();
  for (const animal of animales) {
    lote.exigirQueAdmita(animal.especie);
    if (animal.estado !== 'en_hato') throw new AnimalDadoDeBaja(`El animal ${nombreDe(animal)} ya salió del hato.`);
    if (animal.localidadId !== localidadId)
      throw new AnimalDeOtraFincaQueElLote(`El animal ${nombreDe(animal)} es de otra finca que el lote.`);
    if (animal.loteId === id.valor) throw new CambioSinEfecto(`El animal ${nombreDe(animal)} ya está en el lote.`);
    exigirFechaPosteriorAlLoteAnterior(animal, fecha);
    exigirFechaDentroDeLaVida(animal, { fecha, inicioDelLote });
  }
}

/** Cada animal que sale del lote está en él y la fecha es posterior a cuando entró. */
export function exigirQuePuedanSalir(loteId: string, animales: readonly AnimalParaLote[], fecha: string): void {
  for (const animal of animales) {
    if (animal.loteId !== loteId) throw new AnimalNoEstaEnElLote(`El animal ${nombreDe(animal)} no está en ese lote.`);
    exigirFechaPosteriorAlLoteAnterior(animal, fecha);
  }
}

function exigirFechaPosteriorAlLoteAnterior(animal: AnimalParaLote, fecha: string): void {
  if (animal.desdeEnLote !== null && fecha <= animal.desdeEnLote)
    throw new FechaAnteriorALaVigente(
      `La fecha debe ser posterior al ${animal.desdeEnLote}, cuando el animal ${nombreDe(animal)} entró a su lote.`,
    );
}

function exigirFechaDentroDeLaVida(
  animal: AnimalParaLote,
  { fecha, inicioDelLote }: { fecha: string; inicioDelLote: string },
): void {
  const desde = [animal.fechaDeAlta, animal.desdeEnUbicacion, inicioDelLote].reduce((a, b) => (a > b ? a : b));
  if (fecha < desde)
    throw new FechaAnteriorALaVigente(
      `La fecha no puede ser anterior al ${desde}: el animal ${nombreDe(animal)} llegó a la finca, o el lote empezó, ese día.`,
    );
}
