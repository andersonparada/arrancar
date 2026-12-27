import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { AnimalesVistosDelConteoDto, CorteDelSistemaDto, FichaDeConteoDto } from '../../dto/conteo.dto.js';
import { conteoExistente, conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';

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

/** Los animales vistos hasta ahora, para retomar la Manga si se recargó o se cayó la señal. */
export class ListarAnimalesVistosDelConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Con su categoría y potrero del día del conteo, más los cortes del hato de la finca (sin cantidades).
   * @throws RecursoNoEncontrado si el conteo no existe o no se ve.
   */
  ejecutar(operador: Operador, conteoId: string): Promise<AnimalesVistosDelConteoDto> {
    const { unidadDeTrabajo, repositorio, hato } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoExistente(repositorio, conteoId);
      const { localidadId, fecha } = conteo.instantanea();
      const vistos = new Set(await repositorio.animalesContados(conteo.id));
      const delDia = await hato.animalesDeLaFinca(localidadId, fecha);
      const cortes = new Map<string, CorteDelSistemaDto>();
      const porAnimal = (await hato.deLaFinca(localidadId, fecha)).filter((fila) => fila.loteId === null);
      for (const { parcelaId, especie, categoria, propiedad } of porAnimal)
        cortes.set([parcelaId, especie, categoria, propiedad].join('|'), { parcelaId, especie, categoria, propiedad });
      return { vistos: delDia.filter((animal) => vistos.has(animal.animalId)), cortesDelSistema: [...cortes.values()] };
    });
  }
}
