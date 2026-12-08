import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { versionConEstado } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { VersionDePlantillaDto } from '../../dto/plantilla-de-cheque.dto.js';
import { aDetalle } from '../../formatos-de-cheque/dtos-de-plantillas.js';
import { PlantillaSinCambioDeEstado } from '../../formatos-de-cheque/errores-de-plantillas.js';
import {
  exigirSoporte,
  ultimaVersionExistente,
  type DependenciasDePlantillasDeCheque,
} from './dependencias-de-plantillas-de-cheque.js';

export interface CambioDeEstadoDePlantilla {
  clave: string;
  activa: boolean;
  motivo: string;
}

/**
 * Inactiva o reactiva una base: una versión más con motivo y autor, que es su rastro (la base no vive en la auditoría de
 * una cuenta). Una base inactiva no se ofrece a formatos ni chequeras nuevos; lo que ya la usa sigue imprimiendo.
 */
export class CambiarEstadoDePlantilla {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws RecursoNoEncontrado si la base no existe.
   * @throws PlantillaSinCambioDeEstado si ya estaba en ese estado.
   */
  async ejecutar(operador: Operador, cambio: CambioDeEstadoDePlantilla): Promise<VersionDePlantillaDto> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultima = await ultimaVersionExistente(repositorio, cambio.clave);
      if (ultima.activa === cambio.activa) throw new PlantillaSinCambioDeEstado(cambio.activa);
      await repositorio.agregarVersion(versionConEstado(ultima, cambio));
      return aDetalle((await repositorio.ultimaVersion(cambio.clave))!);
    });
  }
}
