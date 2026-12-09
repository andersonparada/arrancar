import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

type Necesarias = Pick<DependenciasDeAnimales, 'unidadDeTrabajo' | 'consultas'>;

/** La ficha del animal con todos sus historiales. */
export class ObtenerAnimal {
  constructor(private readonly dependencias: Necesarias) {}

  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, animalId: string): Promise<FichaDeAnimalDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.consultas.ficha(animalId));
  }
}
