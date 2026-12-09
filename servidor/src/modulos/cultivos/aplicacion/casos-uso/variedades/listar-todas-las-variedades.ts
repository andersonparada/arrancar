import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VariedadConCultivoDto } from '../../dto/variedad.dto.js';
import type { DependenciasDeVariedades } from './dependencias-de-variedades.js';

/** Las variedades de todos los cultivos de la empresa, ordenadas por cultivo y nombre; alimenta el Excel. */
export class ListarTodasLasVariedades {
  constructor(private readonly dependencias: Pick<DependenciasDeVariedades, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<VariedadConCultivoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listarTodas());
  }
}
