import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoDto } from '../../dto/producto.dto.js';
import type { DependenciasDeProductos } from '../../apoyo/productos/dependencias-de-productos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerProducto extends CasoDeUsoConFuncion<string, ProductoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeProductos, 'guardia' | 'consultas'>) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(operador: Operador, productoId: string): Promise<ProductoDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(productoId);
  }
}
