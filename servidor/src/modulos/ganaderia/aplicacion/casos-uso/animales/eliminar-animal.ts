import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AnimalConHistoria } from '../../../dominio/errores-de-animales.js';
import { publicarAltaAnulada } from './eventos-de-animales.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';

export class EliminarAnimal {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Borra un animal registrado por error: sin cambios de identificación, sin cambios de categoría, ubicación o
   * propiedad, sin crías y sin más pesajes que el del día de su alta (ese se va con él). Queda en la auditoría con su ficha completa. Uno con historia se da de baja, no se borra.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws AnimalConHistoria si ya tiene historia.
   */
  ejecutar(operador: Operador, animalId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, historiales, consultas, auditoria, pesajes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const animal = await animalExistente(repositorio, animalId);
      const { fechaDeAlta } = animal.instantanea();
      const conHistoria =
        (await historiales.tieneHistoriaPosteriorAlAlta(animalId)) ||
        (await repositorio.tieneDescendientes(animal.id)) ||
        (await pesajes.contarDelAnimal(animalId, fechaDeAlta)).fueraDelAlta > 0;
      if (conHistoria) throw new AnimalConHistoria('El animal ya tiene historia: dele de baja en vez de eliminarlo.');
      const anterior = await consultas.ficha(animalId);
      await repositorio.eliminar(animal);
      await auditoria.registrar({ recurso: 'ganaderia.animales', registroId: animalId, accion: 'eliminar', anterior });
      await publicarAltaAnulada(this.dependencias, operador, anterior);
    });
  }
}
