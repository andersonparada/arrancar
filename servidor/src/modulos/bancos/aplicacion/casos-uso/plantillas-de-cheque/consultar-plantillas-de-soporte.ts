import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  PlantillaDeSoporteDto,
  ResumenDeVersionConUsoDto,
  VersionDePlantillaConUsoDto,
} from '../../dto/plantilla-de-cheque.dto.js';
import { aDetalle, aResumen, usoDe, usoDeLaBase } from '../../formatos-de-cheque/dtos-de-plantillas.js';
import {
  exigirSoporte,
  ultimaVersionExistente,
  type DependenciasDePlantillasDeCheque,
} from './dependencias-de-plantillas-de-cheque.js';

/** Todas las bases de la instalación con su versión vigente y cuánto se usa (la suma de todas sus versiones). */
export class ListarPlantillasDeSoporte {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /** @throws AccesoDenegado si quien llama no es de soporte. */
  async ejecutar(operador: Operador): Promise<PlantillaDeSoporteDto[]> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultimas = await repositorio.ultimasVersiones();
      const usos = await repositorio.usoDeLasVersiones();
      return ultimas.map((version) => ({
        clave: version.clave,
        ultima: aResumen(version),
        uso: usoDeLaBase(usos, version.clave),
      }));
    });
  }
}

/** La historia de una base: cada publicación, inactivación o reactivación, con su uso. */
export class ListarVersionesDePlantilla {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws RecursoNoEncontrado si no hay una base con esa clave.
   */
  async ejecutar(operador: Operador, clave: string): Promise<ResumenDeVersionConUsoDto[]> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await ultimaVersionExistente(repositorio, clave);
      const versiones = await repositorio.versiones(clave);
      const usos = await repositorio.usoDeLasVersiones();
      return versiones.map((version) => ({ ...aResumen(version), uso: usoDe(usos, clave, version.numero) }));
    });
  }
}

/** Una versión con su formato completo y su uso. */
export class ObtenerVersionDePlantilla {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws RecursoNoEncontrado si no existe la base o la versión.
   */
  async ejecutar(
    operador: Operador,
    referencia: { clave: string; numero: number },
  ): Promise<VersionDePlantillaConUsoDto> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const version = await repositorio.version(referencia.clave, referencia.numero);
      if (!version) throw new RecursoNoEncontrado('La versión de la plantilla de cheque');
      const usos = await repositorio.usoDeLasVersiones();
      return { ...aDetalle(version), uso: usoDe(usos, version.clave, version.numero) };
    });
  }
}
