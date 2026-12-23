import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ControlDeExistenciasEncendido } from '../../../dominio/errores-de-descarga.js';
import {
  cambiarLoQueDescarga,
  type DependenciasDeCambioDeExistencia,
} from '../../apoyo/productos/cambio-de-existencia.js';
import { productoExistente } from '../../apoyo/productos/dependencias-de-productos.js';
import type { ProductoDto } from '../../dto/producto.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export class VenderSinControlDeExistencia extends CasoDeUsoConFuncion<string[], ProductoDto[]> {
  readonly requisito = segunLaOperacion('Solo con el control de existencias apagado; lo lee con el candado tomado');

  constructor(private readonly dependencias: DependenciasDeCambioDeExistencia) {
    super(dependencias.guardia);
  }

  /**
   * «Vender sin control de existencia» (§24.2): los productos elegidos pasan a bien sin existencia, todos o ninguno.
   * @throws ControlDeExistenciasEncendido si la empresa controla existencias.
   * @throws RecursoNoEncontrado o ProductoInvalido si alguno no existe o no descarga.
   */
  protected async correr(operador: Operador, productoIds: string[]): Promise<ProductoDto[]> {
    if (await this.dependencias.control.activo(operador.cuentaId)) throw new ControlDeExistenciasEncendido();
    const cambiados: ProductoDto[] = [];
    for (const id of new Set(productoIds)) {
      const producto = await productoExistente(this.dependencias.repositorio, id);
      cambiados.push(await cambiarLoQueDescarga(this.dependencias, producto, (p) => p.venderSinControl()));
    }
    return cambiados;
  }
}
