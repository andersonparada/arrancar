import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { FichaDeConteoDto } from '../../dto/conteo.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';

interface AnimalDelConteo {
  conteoId: string;
  animalId: string;
}

/** Anota un solo animal visto en la Manga; repetirlo no cambia nada, así que un reintento con mala señal no estorba. */
export class AnotarAnimalContado {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * @throws RecursoNoEncontrado si el conteo o el animal no existen o no se ven.
   * @throws ConteoCerrado si el conteo ya no está abierto.
   */
  ejecutar(operador: Operador, { conteoId, animalId }: AnimalDelConteo): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirAbierto();
      await animalExistente(animales, animalId);
      await repositorio.agregarAnimalContado(conteo, animalId);
      return consultas.obtener(conteoId);
    });
  }
}

/** Quita un animal que se anotó por error; si no estaba anotado no hace nada. */
export class QuitarAnimalContado {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * @throws RecursoNoEncontrado si el conteo no existe o no se ve.
   * @throws ConteoCerrado si el conteo ya no está abierto.
   */
  ejecutar(operador: Operador, { conteoId, animalId }: AnimalDelConteo): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirAbierto();
      await repositorio.quitarAnimalContado(conteo, animalId);
      return consultas.obtener(conteoId);
    });
  }
}
