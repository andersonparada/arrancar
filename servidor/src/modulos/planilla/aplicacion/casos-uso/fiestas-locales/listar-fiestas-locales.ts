import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiestaLocalDto } from '../../dto/fiesta-local.dto.js';
import type { DependenciasDeFiestasLocales } from './dependencias-de-fiestas-locales.js';

/** Las fiestas locales de la empresa, ordenados por nombre. */
export class ListarFiestasLocales {
  constructor(private readonly dependencias: Pick<DependenciasDeFiestasLocales, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<FiestaLocalDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
