import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiestaLocalDto } from '../../dto/fiesta-local.dto.js';
import type { DependenciasDeFiestasLocales } from './dependencias-de-fiestas-locales.js';

export class ObtenerFiestaLocal {
  constructor(private readonly dependencias: Pick<DependenciasDeFiestasLocales, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, fiestaLocalId: string): Promise<FiestaLocalDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(fiestaLocalId));
  }
}
