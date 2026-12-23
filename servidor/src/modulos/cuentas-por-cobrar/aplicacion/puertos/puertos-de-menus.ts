import type { DatosDeMenu } from '../../dominio/menu-del-dia.js';
import type { MenuDto, ProductoParaElMenuDto } from '../dto/menu.dto.js';

/** Guarda los menús del día; la seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDeMenus {
  agregar(empresaId: string, datos: DatosDeMenu): Promise<string>;
  /** Cambia el menú y reemplaza sus renglones. */
  guardar(menu: MenuDto, datos: DatosDeMenu): Promise<void>;
  eliminar(menuId: string): Promise<void>;
  /** Con las ventas de todas las cajas, aunque quien pregunta no las vea. */
  tieneVentas(menuId: string): Promise<boolean>;
}

export interface ConsultasDeMenus {
  /** Los menús de una fecha o, sin fecha, los más recientes. */
  listar(fecha: string | null): Promise<MenuDto[]>;
  /** Nulo si no existe o no es de la empresa. */
  buscar(menuId: string): Promise<MenuDto | null>;
  /** Lo vendido de cada producto de un menú en ventas vigentes de todas las cajas. */
  vendido(menuId: string): Promise<ReadonlyMap<string, number>>;
  /** Todos los productos de la empresa, por nombre. */
  productos(): Promise<ProductoParaElMenuDto[]>;
}
