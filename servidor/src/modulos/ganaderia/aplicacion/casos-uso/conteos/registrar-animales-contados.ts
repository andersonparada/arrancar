import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConteoInvalido } from '../../../dominio/errores-de-conteos.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { FichaDeConteoDto, SolicitudDeAnimalesContados } from '../../dto/conteo.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';

const MAXIMO_DE_ANIMALES = 5000;

interface Contados {
  conteoId: string;
  solicitud: SolicitudDeAnimalesContados;
}

export class RegistrarAnimalesContados {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Reemplaza los animales que se vieron en el conteo por arete (la Manga): de ahí sale quién faltó. Solo se cambia
   * mientras el conteo está abierto; un animal repetido cuenta una vez.
   * @throws RecursoNoEncontrado si el conteo o un animal no existen o no se ven.
   * @throws ConteoCerrado si el conteo ya no está abierto.
   * @throws ConteoInvalido si son más de 5,000 animales.
   */
  ejecutar(operador: Operador, { conteoId, solicitud }: Contados): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirAbierto();
      const ids = [...new Set(solicitud.animalIds)];
      if (ids.length > MAXIMO_DE_ANIMALES) throw new ConteoInvalido('Un conteo lleva hasta 5,000 animales vistos.');
      for (const id of ids) await animalExistente(animales, id);
      await repositorio.reemplazarAnimalesContados(conteo, ids);
      return consultas.obtener(conteoId);
    });
  }
}
