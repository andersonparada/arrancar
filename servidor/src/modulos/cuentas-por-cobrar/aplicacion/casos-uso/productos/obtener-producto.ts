import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoDto } from '../../dto/producto.dto.js';
import type { DependenciasDeProductos } from './dependencias-de-productos.js';

export class ObtenerProducto {
  constructor(private readonly dependencias: Pick<DependenciasDeProductos, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, productoId: string): Promise<ProductoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(productoId));
  }
}
