import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { versionPublicada } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { VersionDePlantillaDto } from '../../dto/plantilla-de-cheque.dto.js';
import { aDetalle } from '../../formatos-de-cheque/dtos-de-plantillas.js';
import {
  PlantillaDeChequeInactiva,
  VersionDePlantillaDesactualizada,
} from '../../formatos-de-cheque/errores-de-plantillas.js';
import { formatoPublicable } from '../../formatos-de-cheque/formato-publicable.js';
import {
  exigirSoporte,
  ultimaVersionExistente,
  type DependenciasDePlantillasDeCheque,
} from './dependencias-de-plantillas-de-cheque.js';

export interface PublicacionDeVersion {
  clave: string;
  /** El número de versión que abrió el editor: si ya hay una posterior, se rechaza. */
  basadaEn: number;
  nombre: string;
  descripcion: string;
  formato: unknown;
  motivo: string;
}

/** Publica una versión nueva de una base: el formato completo, validado, con su motivo. */
export class PublicarVersionDePlantilla {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws RecursoNoEncontrado si la base no existe.
   * @throws FormatoDeChequeInvalido o CampoFueraDelPapel si el formato no sirve.
   * @throws VersionDePlantillaDesactualizada si `basadaEn` no es la última, o si otra publicación llegó primero.
   * @throws PlantillaDeChequeInactiva si la base está inactiva.
   */
  async ejecutar(operador: Operador, solicitud: PublicacionDeVersion): Promise<VersionDePlantillaDto> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    const formato = formatoPublicable(solicitud.formato);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultima = await ultimaVersionExistente(repositorio, solicitud.clave);
      if (ultima.numero !== solicitud.basadaEn) throw new VersionDePlantillaDesactualizada();
      if (!ultima.activa) throw new PlantillaDeChequeInactiva();
      const nueva = versionPublicada(ultima, { ...solicitud, formato });
      await repositorio.agregarVersion(nueva);
      return aDetalle((await repositorio.ultimaVersion(solicitud.clave))!);
    });
  }
}
