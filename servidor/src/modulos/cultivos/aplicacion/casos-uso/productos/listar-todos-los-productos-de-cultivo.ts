import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoConCultivoDto } from '../../dto/producto-de-cultivo.dto.js';
import type { DependenciasDeProductos } from './productos-de-cultivo.js';

/** Los productos de todos los cultivos de la empresa, ordenados por cultivo; alimenta el Excel. */
export class ListarTodosLosProductosDeCultivo {
  constructor(private readonly dependencias: Pick<DependenciasDeProductos, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<ProductoConCultivoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listarTodos());
  }
}
