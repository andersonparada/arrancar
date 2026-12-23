import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { menuValido } from '../../../dominio/menu-del-dia.js';
import {
  exigirProductosActivos,
  menuExistente,
  RECURSO_DE_MENUS,
  type DependenciasDeMenus,
} from '../../apoyo/menus/dependencias-de-menus.js';
import type { MenuDto, SolicitudDeMenu } from '../../dto/menu.dto.js';

export class CrearMenu extends CasoDeUsoConFuncion<SolicitudDeMenu, MenuDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeMenus) {
    super(dependencias.guardia);
  }

  /**
   * Un precio del día distinto del precio del producto queda en la auditoría (`corregir`, S-09).
   * @throws MenuInvalido o ProductoNoVendible si los datos no sirven.
   * @throws RecursoDuplicado si ya hay un menú con ese nombre ese día.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeMenu): Promise<MenuDto> {
    const { menus, consultas, productos, auditoria } = this.dependencias;
    const datos = menuValido(solicitud);
    await exigirProductosActivos(productos, datos);
    const menu = await menuExistente(consultas, await menus.agregar(operador.empresaId, datos));
    if (menu.renglones.some((renglon) => renglon.precioDelDia !== null)) {
      await auditoria.registrar({ recurso: RECURSO_DE_MENUS, registroId: menu.id, accion: 'corregir', anterior: menu });
    }
    return menu;
  }
}
