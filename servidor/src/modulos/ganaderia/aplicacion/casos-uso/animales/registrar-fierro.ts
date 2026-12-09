import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fierroDelAnimalValido } from '../../../dominio/fierro-del-animal.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { SolicitudDeFierroDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';

interface FierroDelAnimal {
  animalId: string;
  solicitud: SolicitudDeFierroDeAnimal;
}

/** Pone un fierro (propio o ajeno) al animal en una fecha. Un animal puede llevar varios a la vez. */
export class RegistrarFierro {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * @throws RecursoNoEncontrado si el animal o el fierro no existen o no se ven.
   * @throws FierroDelAnimalInvalido o FechaFutura si no cumple las reglas.
   */
  ejecutar(operador: Operador, { animalId, solicitud }: FierroDelAnimal): Promise<FichaDeAnimalDto> {
    const { unidadDeTrabajo, repositorio, historiales, consultas, fierros, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del fierro');
      await animalExistente(repositorio, animalId);
      const { fierroId, fierroAjeno } = fierroDelAnimalValido(solicitud, true);
      if (fierroId !== null) await fierros.obtener(fierroId);
      await historiales.agregarFierro(animalId, { fecha: solicitud.fecha, fierroId, fierroAjeno });
      return consultas.ficha(animalId);
    });
  }
}
