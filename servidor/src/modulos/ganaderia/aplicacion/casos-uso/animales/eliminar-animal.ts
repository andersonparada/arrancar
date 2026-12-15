import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AnimalConHistoria } from '../../../dominio/errores-de-animales.js';
import { publicarAltaAnulada } from './eventos-de-animales.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';
import { animalConHistoria } from './historia-del-animal.js';

export class EliminarAnimal {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Borra un animal registrado por error: sin cambios de identificación, sin cambios de categoría, ubicación o
   * propiedad, sin crías, sin eventos de reproducción y sin más pesajes que el del día de su alta (ese se va con él). Queda en la auditoría con su ficha completa. Uno con historia se da de baja, no se borra.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws AnimalConHistoria si ya tiene historia, nació de un parto o vino de una compra (se quitan anulando esos).
   * @throws PeriodoCerradoEnGanaderia si su alta cae dentro del cierre de Ganadería.
   */
  ejecutar(operador: Operador, animalId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const animal = await animalExistente(repositorio, animalId);
      await cierre.exigirAbierto(animal.instantanea().fechaDeAlta);
      if (animal.instantanea().origen === 'nacimiento')
        throw new AnimalConHistoria('Es una cría nacida de un parto: anule el parto para quitarla.');
      if ((await repositorio.compraDe(animal.id)) !== null)
        throw new AnimalConHistoria('Es un animal de una compra: anule la compra para quitarlo.');
      if (await animalConHistoria(this.dependencias, animal))
        throw new AnimalConHistoria('El animal ya tiene historia: dele de baja en vez de eliminarlo.');
      const anterior = await consultas.ficha(animalId);
      await repositorio.eliminar(animal);
      await auditoria.registrar({ recurso: 'ganaderia.animales', registroId: animalId, accion: 'eliminar', anterior });
      await publicarAltaAnulada(this.dependencias, operador, anterior);
    });
  }
}
