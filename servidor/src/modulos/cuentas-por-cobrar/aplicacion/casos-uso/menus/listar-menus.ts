import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { DependenciasDeMenus } from '../../apoyo/menus/dependencias-de-menus.js';
import type { MenuDto } from '../../dto/menu.dto.js';

export class ListarMenus extends CasoDeUsoConFuncion<string | null, MenuDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeMenus) {
    super(dependencias.guardia);
  }

  /** Los menús de una fecha (para copiar el de ayer, se pide el de ayer) o, sin fecha, los más recientes. */
  protected correr(_operador: Operador, fecha: string | null): Promise<MenuDto[]> {
    return this.dependencias.consultas.listar(fecha);
  }
}
