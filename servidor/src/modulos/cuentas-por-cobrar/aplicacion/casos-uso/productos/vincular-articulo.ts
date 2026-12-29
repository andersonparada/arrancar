import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RequiereInventarios } from '../../../dominio/errores-de-descarga.js';
import { ProductoInvalido } from '../../../dominio/reglas-de-producto.js';
import { exigirQueNoSeHagaAlMomento } from '../../apoyo/productos/al-momento.js';
import {
  cambiarLoQueDescarga,
  type DependenciasDeCambioDeExistencia,
} from '../../apoyo/productos/cambio-de-existencia.js';
import { productoExistente } from '../../apoyo/productos/dependencias-de-productos.js';
import type { ProductoDto } from '../../dto/producto.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface VinculoDeArticulo {
  productoId: string;
  articuloId: string;
}

export class VincularArticulo extends CasoDeUsoConFuncion<VinculoDeArticulo, ProductoDto> {
  readonly requisito = segunLaOperacion('Exige el control de existencias; lo lee con el candado tomado');

  constructor(private readonly dependencias: DependenciasDeCambioDeExistencia) {
    super(dependencias.guardia);
  }

  /**
   * «Vincular a un artículo» (§24.2): desde ahora descarga; las ventas pasadas no se descargan.
   * @throws RequiereInventarios si la empresa no controla existencias.
   * @throws RecursoNoEncontrado o ProductoInvalido si el producto o el artículo no sirven.
   */
  protected async correr(operador: Operador, { productoId, articuloId }: VinculoDeArticulo): Promise<ProductoDto> {
    const { control, repositorio, referencias } = this.dependencias;
    if (!(await control.activo(operador.cuentaId))) throw new RequiereInventarios();
    const producto = await productoExistente(repositorio, productoId);
    if (!(await referencias.articulo(articuloId))) {
      throw new ProductoInvalido('El artículo elegido no existe en Inventarios.');
    }
    await exigirQueNoSeHagaAlMomento(this.dependencias.recetasAlMomento, operador, articuloId);
    return cambiarLoQueDescarga(this.dependencias, producto, (p) => p.vincularArticulo(articuloId));
  }
}
