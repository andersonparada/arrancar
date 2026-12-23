import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { MenuConVentas } from '../../../dominio/errores-de-menus.js';
import { cambiaronLosPreciosDelDia, menuValido } from '../../../dominio/menu-del-dia.js';
import {
  exigirProductosActivos,
  menuExistente,
  RECURSO_DE_MENUS,
  type DependenciasDeMenus,
} from '../../apoyo/menus/dependencias-de-menus.js';
import type { MenuDto, SolicitudDeMenu } from '../../dto/menu.dto.js';

interface CambioDeMenu {
  menuId: string;
  solicitud: SolicitudDeMenu;
}

export class ActualizarMenu extends CasoDeUsoConFuncion<CambioDeMenu, MenuDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeMenus) {
    super(dependencias.guardia);
  }

  /**
   * El cambio de un precio del día queda en la auditoría (`corregir`, con el antes y el después); inactivar y
   * reactivar, también.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws MenuConVentas si ya tiene ventas y se cambia su fecha.
   */
  protected async correr(_operador: Operador, { menuId, solicitud }: CambioDeMenu): Promise<MenuDto> {
    const { menus, consultas, productos } = this.dependencias;
    const anterior = await menuExistente(consultas, menuId);
    const datos = menuValido(solicitud);
    await exigirProductosActivos(productos, datos);
    if (datos.fecha !== anterior.fecha && (await menus.tieneVentas(menuId))) throw new MenuConVentas();
    await menus.guardar(anterior, datos);
    const actual = await menuExistente(consultas, menuId);
    await this.auditar(anterior, actual);
    return actual;
  }

  private async auditar(anterior: MenuDto, actual: MenuDto): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: RECURSO_DE_MENUS, registroId: anterior.id };
    if (cambiaronLosPreciosDelDia(anterior.renglones, actual.renglones)) {
      await auditoria.registrar({ ...entrada, accion: 'corregir', anterior: { antes: anterior, despues: actual } });
    }
    await auditarCambioDeEstado(auditoria, {
      ...entrada,
      anterior,
      activoAntes: anterior.activo,
      activoDespues: actual.activo,
    });
  }
}
