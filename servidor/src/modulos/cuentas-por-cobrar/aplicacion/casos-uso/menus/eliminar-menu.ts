import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { MenuConVentas } from '../../../dominio/errores-de-menus.js';
import { menuExistente, RECURSO_DE_MENUS, type DependenciasDeMenus } from '../../apoyo/menus/dependencias-de-menus.js';

export class EliminarMenu extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeMenus) {
    super(dependencias.guardia);
  }

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws MenuConVentas si ya tiene ventas.
   */
  protected async correr(_operador: Operador, menuId: string): Promise<void> {
    const { menus, consultas, auditoria } = this.dependencias;
    const anterior = await menuExistente(consultas, menuId);
    if (await menus.tieneVentas(menuId)) throw new MenuConVentas();
    await menus.eliminar(menuId);
    await auditoria.registrar({ recurso: RECURSO_DE_MENUS, registroId: menuId, accion: 'eliminar', anterior });
  }
}
