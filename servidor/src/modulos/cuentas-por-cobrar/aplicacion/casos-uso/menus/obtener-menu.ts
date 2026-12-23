import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { menuExistente, type DependenciasDeMenus } from '../../apoyo/menus/dependencias-de-menus.js';
import type { MenuDto } from '../../dto/menu.dto.js';

export class ObtenerMenu extends CasoDeUsoConFuncion<string, MenuDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeMenus) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected correr(_operador: Operador, menuId: string): Promise<MenuDto> {
    return menuExistente(this.dependencias.consultas, menuId);
  }
}
