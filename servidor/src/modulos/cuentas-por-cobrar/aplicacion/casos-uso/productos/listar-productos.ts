import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoDto } from '../../dto/producto.dto.js';
import type { DependenciasDeProductos } from './dependencias-de-productos.js';

/** Los productos de la empresa, ordenados por nombre. */
export class ListarProductos {
  constructor(private readonly dependencias: Pick<DependenciasDeProductos, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<ProductoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
