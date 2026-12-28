import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { CATALOGO_DE_ESPECIES, ESPECIES_MANEJADAS, seLlevaPorAnimal, type Especie } from './especies.js';

/** La especie existe en el catálogo pero la empresa no la maneja, o el sistema aún no la sabe manejar. */
export class EspecieNoHabilitada extends DatoInvalido {
  readonly codigo = 'especie_no_habilitada';
}

/** Las especies que la empresa puede usar: las que configuró, siempre que el sistema ya las sepa manejar. */
export function especiesUsables(configuradas: readonly Especie[]): Especie[] {
  return configuradas.filter((especie) => (ESPECIES_MANEJADAS as readonly Especie[]).includes(especie));
}

/** @throws EspecieNoHabilitada si la empresa no puede usar la especie. */
export function exigirEspecieUsable(especie: Especie, configuradas: readonly Especie[]): void {
  if (especiesUsables(configuradas).includes(especie)) return;
  throw new EspecieNoHabilitada(`La especie «${CATALOGO_DE_ESPECIES[especie].nombre}» no está habilitada.`);
}

/** La especie no tiene animales uno por uno: sus cabezas van en un lote. */
export class EspecieSinAnimales extends DatoInvalido {
  readonly codigo = 'especie_sin_animales';
}

/** @throws EspecieSinAnimales si la especie solo se lleva por cabezas (aves). */
export function exigirEspecieConAnimales(especie: Especie): void {
  if (seLlevaPorAnimal(especie)) return;
  throw new EspecieSinAnimales(
    `${CATALOGO_DE_ESPECIES[especie].nombre}: no se registran animal por animal. Llévelas por cabezas en un lote.`,
  );
}
