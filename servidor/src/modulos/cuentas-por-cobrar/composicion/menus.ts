import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ActualizarMenu } from '../aplicacion/casos-uso/menus/actualizar-menu.js';
import { CrearMenu } from '../aplicacion/casos-uso/menus/crear-menu.js';
import { EliminarMenu } from '../aplicacion/casos-uso/menus/eliminar-menu.js';
import { ListarProductosDelMenu } from '../aplicacion/casos-uso/menus/listar-productos-del-menu.js';
import { ListarMenus } from '../aplicacion/casos-uso/menus/listar-menus.js';
import { ObtenerMenu } from '../aplicacion/casos-uso/menus/obtener-menu.js';
import { MenusControlador } from '../http/menus.controlador.js';
import { rutasMenus } from '../http/menus.rutas.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { MenusDrizzle } from '../infraestructura/persistencia/menus.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de los menús del día. */
export function rutasDeMenus() {
  const menus = new MenusDrizzle();
  const dependencias = {
    guardia: guardiaDeFunciones(),
    auditoria: dependenciasCompartidas().auditoria,
    menus,
    consultas: menus,
    productos: new ConsultasParaVenderDrizzle(),
  };
  return rutasMenus(
    new MenusControlador({
      listar: new ListarMenus(dependencias),
      productos: new ListarProductosDelMenu(dependencias),
      obtener: new ObtenerMenu(dependencias),
      crear: new CrearMenu(dependencias),
      actualizar: new ActualizarMenu(dependencias),
      eliminar: new EliminarMenu(dependencias),
    }),
  );
}
