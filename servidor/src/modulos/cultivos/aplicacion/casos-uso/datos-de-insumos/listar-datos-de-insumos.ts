import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeInsumoDto } from '../../dto/datos-de-insumo.dto.js';
import type { DependenciasDeDatosDeInsumos } from './dependencias-de-datos-de-insumos.js';

/** Los insumos que ya tienen datos agronómicos, ordenados por el nombre del artículo. */
export class ListarDatosDeInsumos {
  constructor(private readonly dependencias: Pick<DependenciasDeDatosDeInsumos, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<DatosDeInsumoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
