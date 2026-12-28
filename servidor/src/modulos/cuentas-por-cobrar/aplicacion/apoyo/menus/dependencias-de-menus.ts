import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ProductoNoVendible } from '../../../dominio/errores-de-ventas.js';
import type { DatosDeMenu } from '../../../dominio/menu-del-dia.js';
import type { ConsultasDeMenus, RepositorioDeMenus } from '../../puertos/puertos-de-menus.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { MenuDto } from '../../dto/menu.dto.js';

export const RECURSO_DE_MENUS = 'cuentas-por-cobrar.menus';

export interface DependenciasDeMenus {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  menus: RepositorioDeMenus;
  consultas: ConsultasDeMenus;
  productos: Pick<ConsultasParaVender, 'productos'>;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function menuExistente(consultas: ConsultasDeMenus, menuId: string): Promise<MenuDto> {
  const menu = await consultas.buscar(menuId);
  if (!menu) throw new RecursoNoEncontrado('El menú');
  return menu;
}

/** @throws ProductoNoVendible si algún producto no existe o está inactivo. */
export async function exigirProductosActivos(
  productos: DependenciasDeMenus['productos'],
  { renglones }: DatosDeMenu,
): Promise<void> {
  const hallados = await productos.productos(renglones.map((renglon) => renglon.productoId));
  if (hallados.length !== renglones.length || hallados.some((producto) => !producto.activo)) {
    throw new ProductoNoVendible('Un producto del menú no existe o está inactivo.');
  }
  const pactado = hallados.find((producto) => producto.precioPactado);
  if (pactado) {
    throw new ProductoNoVendible(`«${pactado.nombre}» se vende a precio pactado: no va en un menú del día.`);
  }
}
