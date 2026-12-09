import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoDto } from '../../dto/producto.dto.js';
import type { DependenciasDeProductos } from '../../apoyo/productos/dependencias-de-productos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Los productos de la empresa, ordenados por nombre. */
export class ListarProductos extends CasoDeUsoConFuncion<void, ProductoDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeProductos, 'guardia' | 'consultas'>) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<ProductoDto[]> {
    const { consultas } = this.dependencias;
    return consultas.listar();
  }
}
