import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esClaveDePlantilla, plantillaDeFabrica } from '../../../dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { versionPublicada } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { VersionDePlantillaDto } from '../../dto/plantilla-de-cheque.dto.js';
import { aDetalle } from '../../formatos-de-cheque/dtos-de-plantillas.js';
import {
  PlantillaDeChequeInactiva,
  PlantillaSinVersionDeFabrica,
} from '../../formatos-de-cheque/errores-de-plantillas.js';
import {
  exigirSoporte,
  ultimaVersionExistente,
  type DependenciasDePlantillasDeCheque,
} from './dependencias-de-plantillas-de-cheque.js';

/** «Volver a la de fábrica»: publica una versión nueva con el nombre, la descripción y el formato de la semilla. No borra nada. */
export class VolverALaDeFabrica {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws PlantillaSinVersionDeFabrica si la base no es una de las cuatro de fábrica.
   * @throws RecursoNoEncontrado si la base no existe.
   * @throws PlantillaDeChequeInactiva si la base está inactiva.
   */
  async ejecutar(
    operador: Operador,
    { clave, motivo }: { clave: string; motivo: string },
  ): Promise<VersionDePlantillaDto> {
    exigirSoporte(operador);
    if (!esClaveDePlantilla(clave)) throw new PlantillaSinVersionDeFabrica();
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    const { nombre, descripcion, formato } = plantillaDeFabrica(clave);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultima = await ultimaVersionExistente(repositorio, clave);
      if (!ultima.activa) throw new PlantillaDeChequeInactiva();
      await repositorio.agregarVersion(versionPublicada(ultima, { nombre, descripcion, formato, motivo }));
      return aDetalle((await repositorio.ultimaVersion(clave))!);
    });
  }
}
