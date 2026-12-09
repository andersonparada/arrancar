import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { primeraVersion } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { VersionDePlantillaDto } from '../../dto/plantilla-de-cheque.dto.js';
import { aDetalle } from '../../formatos-de-cheque/dtos-de-plantillas.js';
import { PlantillaDeChequeYaExiste, PlantillaNuevaIncompleta } from '../../formatos-de-cheque/errores-de-plantillas.js';
import { formatoPublicable } from '../../formatos-de-cheque/formato-publicable.js';
import type { FormatoDeCheque } from '../../../dominio/formatos-de-cheque/tipos.js';
import {
  exigirSoporte,
  ultimaVersionExistente,
  type DependenciasDePlantillasDeCheque,
} from './dependencias-de-plantillas-de-cheque.js';

/** Los datos de una base nueva: el formato completo o la base de la que se copia, no ambos. */
export interface SolicitudDePlantillaNueva {
  clave: string;
  nombre: string;
  descripcion: string;
  formato?: unknown;
  copiaDe?: string;
}

/** Crea una base de cheque de la instalación (versión 1), con un formato propio o copiado de otra. */
export class CrearPlantillaDeCheque {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws PlantillaNuevaIncompleta si falta el formato o vienen el formato y la base a copiar.
   * @throws FormatoDeChequeInvalido o CampoFueraDelPapel si el formato no sirve.
   * @throws PlantillaDeChequeYaExiste si la clave ya existe.
   * @throws RecursoNoEncontrado si la base a copiar no existe.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDePlantillaNueva): Promise<VersionDePlantillaDto> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    const propio = this.formatoPropio(solicitud);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (await repositorio.existe(solicitud.clave)) throw new PlantillaDeChequeYaExiste();
      const formato = propio ?? (await this.formatoCopiado(solicitud.copiaDe as string));
      const version = primeraVersion(solicitud.clave, {
        nombre: solicitud.nombre,
        descripcion: solicitud.descripcion,
        formato,
      });
      await repositorio.agregarBase(solicitud.clave);
      await repositorio.agregarVersion(version);
      return aDetalle((await repositorio.ultimaVersion(solicitud.clave))!);
    });
  }

  private formatoPropio({ formato, copiaDe }: SolicitudDePlantillaNueva): FormatoDeCheque | null {
    if ((formato === undefined) === (copiaDe === undefined)) throw new PlantillaNuevaIncompleta();
    return formato === undefined ? null : formatoPublicable(formato);
  }

  private async formatoCopiado(clave: string): Promise<FormatoDeCheque> {
    return (await ultimaVersionExistente(this.dependencias.repositorio, clave)).formato;
  }
}
