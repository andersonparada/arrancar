import { and, eq, inArray } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MenusDelDia } from '../../dominio/precio-del-menu.js';
import { menusDelDia, renglonesDeMenu } from './combos-y-menus.tablas.js';

/** De esos menús, los activos de la fecha, con el precio del día de cada producto en centavos. */
export async function menusActivos(ids: readonly string[], fecha: string): Promise<MenusDelDia> {
  const filas = await transaccionEnCurso()
    .select({
      menuId: renglonesDeMenu.menuId,
      productoId: renglonesDeMenu.productoId,
      precioDelDia: renglonesDeMenu.precioDelDia,
    })
    .from(renglonesDeMenu)
    .innerJoin(menusDelDia, eq(menusDelDia.id, renglonesDeMenu.menuId))
    .where(and(inArray(menusDelDia.id, [...ids]), eq(menusDelDia.fecha, fecha), eq(menusDelDia.activo, true)));
  const menus = new Map<string, Map<string, number | null>>();
  for (const { menuId, productoId, precioDelDia } of filas) {
    const renglones = menus.get(menuId) ?? new Map<string, number | null>();
    menus.set(menuId, renglones.set(productoId, precioDelDia === null ? null : aCentavos(precioDelDia)));
  }
  return menus;
}
