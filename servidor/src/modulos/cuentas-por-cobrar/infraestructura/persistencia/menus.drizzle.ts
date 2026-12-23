import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MenuDto, ProductoParaElMenuDto, RenglonDeMenuDto } from '../../aplicacion/dto/menu.dto.js';
import type { ConsultasDeMenus, RepositorioDeMenus } from '../../aplicacion/puertos/puertos-de-menus.js';
import type { DatosDeMenu } from '../../dominio/menu-del-dia.js';
import { menusDelDia, renglonesDeMenu } from './combos-y-menus.tablas.js';
import { productos } from './productos.tablas.js';

const MENUS_RECIENTES = 100;

type Fila = typeof menusDelDia.$inferSelect;

async function renglonesDe(ids: string[]): Promise<(RenglonDeMenuDto & { menuId: string })[]> {
  if (ids.length === 0) return [];
  return transaccionEnCurso()
    .select({
      menuId: renglonesDeMenu.menuId,
      productoId: renglonesDeMenu.productoId,
      producto: productos.nombre,
      precio: productos.precio,
      precioDelDia: renglonesDeMenu.precioDelDia,
      cupo: renglonesDeMenu.cupo,
    })
    .from(renglonesDeMenu)
    .innerJoin(productos, eq(productos.id, renglonesDeMenu.productoId))
    .where(inArray(renglonesDeMenu.menuId, ids))
    .orderBy(asc(productos.nombre));
}

async function conRenglones(filas: Fila[]): Promise<MenuDto[]> {
  const renglones = await renglonesDe(filas.map((fila) => fila.id));
  return filas.map(({ id, fecha, nombre, activo }) => ({
    id,
    fecha,
    nombre,
    activo,
    renglones: renglones.filter((renglon) => renglon.menuId === id).map(({ menuId: _menu, ...renglon }) => renglon),
  }));
}

/** Los menús del día; las tablas tienen seguridad por empresa (RLS). */
export class MenusDrizzle implements RepositorioDeMenus, ConsultasDeMenus {
  async listar(fecha: string | null): Promise<MenuDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(menusDelDia)
      .where(and(fecha ? eq(menusDelDia.fecha, fecha) : undefined))
      .orderBy(desc(menusDelDia.fecha), asc(menusDelDia.nombre))
      .limit(MENUS_RECIENTES);
    return conRenglones(filas);
  }

  async buscar(menuId: string): Promise<MenuDto | null> {
    const filas = await transaccionEnCurso().select().from(menusDelDia).where(eq(menusDelDia.id, menuId));
    return (await conRenglones(filas))[0] ?? null;
  }

  async agregar(empresaId: string, { renglones, ...datos }: DatosDeMenu): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(menusDelDia)
      .values({ ...datos, empresaId })
      .returning({ id: menusDelDia.id });
    await this.escribirRenglones({ empresaId, menuId: fila!.id }, renglones);
    return fila!.id;
  }

  async guardar(menu: MenuDto, { renglones, ...datos }: DatosDeMenu): Promise<void> {
    const tx = transaccionEnCurso();
    const [fila] = await tx
      .update(menusDelDia)
      .set(datos)
      .where(eq(menusDelDia.id, menu.id))
      .returning({ empresaId: menusDelDia.empresaId });
    await tx.delete(renglonesDeMenu).where(eq(renglonesDeMenu.menuId, menu.id));
    await this.escribirRenglones({ empresaId: fila!.empresaId, menuId: menu.id }, renglones);
  }

  async eliminar(menuId: string): Promise<void> {
    await transaccionEnCurso().delete(menusDelDia).where(eq(menusDelDia.id, menuId));
  }

  async tieneVentas(menuId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(
      sql`select cuentas_por_cobrar.menu_con_ventas(${menuId}) as hay`,
    );
    return (rows[0] as { hay: boolean }).hay;
  }

  productos(): Promise<ProductoParaElMenuDto[]> {
    return transaccionEnCurso()
      .select({ id: productos.id, nombre: productos.nombre, precio: productos.precio, activo: productos.activo })
      .from(productos)
      .orderBy(asc(productos.nombre));
  }

  async vendido(menuId: string): Promise<ReadonlyMap<string, number>> {
    const { rows } = await transaccionEnCurso().execute(
      sql`select producto_id, cantidad::float8 as cantidad from cuentas_por_cobrar.vendido_del_menu(${menuId})`,
    );
    return new Map((rows as { producto_id: string; cantidad: number }[]).map((r) => [r.producto_id, r.cantidad]));
  }

  private async escribirRenglones(
    destino: { empresaId: string; menuId: string },
    renglones: DatosDeMenu['renglones'],
  ): Promise<void> {
    await transaccionEnCurso()
      .insert(renglonesDeMenu)
      .values(renglones.map((renglon) => ({ ...renglon, ...destino })));
  }
}
