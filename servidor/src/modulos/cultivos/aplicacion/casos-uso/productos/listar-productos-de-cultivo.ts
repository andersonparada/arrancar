import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoDeCultivoDto } from '../../dto/producto-de-cultivo.dto.js';
import type { DependenciasDeProductos } from './productos-de-cultivo.js';

/** Los productos de un cultivo: el principal primero, luego coproductos y subproductos. */
export class ListarProductosDeCultivo {
  constructor(private readonly dependencias: Pick<DependenciasDeProductos, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa. */
  ejecutar(operador: Operador, cultivoId: string): Promise<ProductoDeCultivoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(cultivoId));
  }
}
