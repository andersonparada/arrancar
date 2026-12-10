import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { proponerCategoria } from '../../../dominio/categoria-propuesta.js';
import { cuentaComoParto } from '../../../dominio/reglas-del-parto.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';
import { umbralesDeLaEspecie } from './referencias-del-animal.js';

/** La propuesta del dominio: la categoría que le tocaría hoy al animal, o nada si la actual ya es la que le corresponde. */
export interface CategoriaPropuestaDto {
  categoriaPropuesta: string | null;
}

export class ProponerCategoria {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Solo propone: el usuario confirma con una reclasificación.
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   */
  ejecutar(operador: Operador, animalId: string): Promise<CategoriaPropuestaDto> {
    const { unidadDeTrabajo, repositorio, reloj, configuracion, partos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const animal = (await animalExistente(repositorio, animalId)).instantanea();
      const umbrales = await umbralesDeLaEspecie(configuracion, operador, animal.especie);
      const partosDeCria = (await partos.vigentesDeLaMadre(animalId)).filter((parto) => cuentaComoParto(parto.tipo));
      const categoriaPropuesta = proponerCategoria(
        { ...animal, categoriaActual: animal.categoria, partos: partosDeCria.length, hoy: await reloj.hoy(operador) },
        umbrales,
      );
      return { categoriaPropuesta };
    });
  }
}
