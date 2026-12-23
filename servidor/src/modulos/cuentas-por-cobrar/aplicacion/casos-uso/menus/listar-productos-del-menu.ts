import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { DependenciasDeMenus } from '../../apoyo/menus/dependencias-de-menus.js';
import type { ProductoParaElMenuDto } from '../../dto/menu.dto.js';

export class ListarProductosDelMenu extends CasoDeUsoConFuncion<void, ProductoParaElMenuDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeMenus) {
    super(dependencias.guardia);
  }

  /** Quien arma el menú no tiene por qué poder vender: ve nombre, precio y si está activo, y nada más. */
  protected correr(_operador: Operador): Promise<ProductoParaElMenuDto[]> {
    return this.dependencias.consultas.productos();
  }
}
