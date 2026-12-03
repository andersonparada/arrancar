import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { CATALOGO_DE_ESPECIES, ESPECIES_DE_LA_FASE_1, type Especie } from './especies.js';

/** La especie existe en el catálogo pero la empresa no la maneja, o el sistema aún no la sabe manejar. */
export class EspecieNoHabilitada extends DatoInvalido {
  readonly codigo = 'especie_no_habilitada';
}

/** Las especies que la empresa puede usar: las que configuró, siempre que la fase actual del sistema las maneje. */
export function especiesUsables(configuradas: readonly Especie[]): Especie[] {
  return configuradas.filter((especie) => (ESPECIES_DE_LA_FASE_1 as readonly Especie[]).includes(especie));
}

/** @throws EspecieNoHabilitada si la empresa no puede usar la especie. */
export function exigirEspecieUsable(especie: Especie, configuradas: readonly Especie[]): void {
  if (especiesUsables(configuradas).includes(especie)) return;
  throw new EspecieNoHabilitada(`La especie «${CATALOGO_DE_ESPECIES[especie].nombre}» no está habilitada.`);
}
