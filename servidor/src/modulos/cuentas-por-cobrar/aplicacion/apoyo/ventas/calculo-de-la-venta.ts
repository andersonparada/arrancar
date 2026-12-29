import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CalculoDeLineas, type LineaPedida, type ProductoParaVender } from '../../../dominio/calculo-de-lineas.js';
import { cambiaElPrecio } from '../../../dominio/precio-al-vender.js';
import { conElPrecioDelMenu, type MenusDelDia } from '../../../dominio/precio-del-menu.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

export interface LineasPorCalcular {
  operador: Operador;
  lineas: readonly LineaPedida[];
  /** Nula: hoy. */
  fecha: string | null;
  funciones: FuncionesDeLaEmpresa;
  /** Copia una factura ya emitida: sus precios mandan y su descuento no pide segunda persona. */
  precioEscrito?: boolean;
  /** Quien vende tiene `ventas.escribir-precio`. */
  puedeEscribirPrecio?: boolean;
}

type Dependencias = Pick<DependenciasDeVentas, 'paraVender' | 'controles' | 'reloj'>;

const SIN_TOPES = { sinPermisoEnCentesimas: 10_000, maximoEnCentesimas: 10_000 };

/** Los menús nombrados que están activos el día de la venta. */
async function menusDe(
  { paraVender, reloj }: Dependencias,
  { operador, lineas, fecha }: LineasPorCalcular,
): Promise<MenusDelDia> {
  const ids = [...new Set(lineas.flatMap((linea) => (linea.menuId ? [linea.menuId] : [])))];
  if (ids.length === 0) return new Map();
  return paraVender.menus(ids, fecha ?? (await reloj.hoy(operador)));
}

/** Los topes de la empresa; la copia de una factura ya emitida no los tiene. */
function topesDe(
  { precioEscrito }: LineasPorCalcular,
  controles: { topeDeDescuentoSinPermiso: number; topeMaximoDeDescuento: number },
) {
  if (precioEscrito) return SIN_TOPES;
  return {
    sinPermisoEnCentesimas: Math.round(controles.topeDeDescuentoSinPermiso * 100),
    maximoEnCentesimas: Math.round(controles.topeMaximoDeDescuento * 100),
  };
}

/** Un precio distinto del que rige, o uno pactado, se rechaza sin el permiso: nunca se ignora. @throws AccesoDenegado */
function exigirPermisoDelPrecio(
  { lineas, puedeEscribirPrecio }: LineasPorCalcular,
  productos: ReadonlyMap<string, ProductoParaVender>,
  menus: MenusDelDia,
): void {
  if (puedeEscribirPrecio) return;
  const cambiado = lineas.some((linea) => {
    const producto = productos.get(linea.productoId);
    return !!producto && cambiaElPrecio(linea, conElPrecioDelMenu(producto, linea.menuId, menus));
  });
  if (cambiado) throw new AccesoDenegado('No puede escribir precios. Pida a un encargado que registre esta venta.');
}

/** Solo se averigua si algo de lo pedido (o de un combo) se hace al momento de venderlo. */
async function hayProduccion(
  { paraVender }: Dependencias,
  { operador }: LineasPorCalcular,
  productos: readonly ProductoParaVender[],
): Promise<boolean> {
  const llevaReceta = (producto: ProductoParaVender): boolean =>
    producto.descarga === 'receta' || producto.componentes.some((parte) => llevaReceta(parte.producto));
  return productos.some(llevaReceta) && paraVender.produccionContratada(operador.cuentaId);
}

/** Calcula las líneas pedidas con los precios, los menús y los topes del servidor (S-09). */
export async function calcularLineas(dependencias: Dependencias, pedido: LineasPorCalcular) {
  const { paraVender, controles } = dependencias;
  const { operador, lineas, funciones } = pedido;
  const productos = await paraVender.productos([...new Set(lineas.map((linea) => linea.productoId))]);
  const controlaExistencias =
    funciones.controlDeExistencias && (await paraVender.inventariosContratados(operador.cuentaId));
  const { topeDeDescuentoSinPermiso, topeMaximoDeDescuento, sinExistencia, loteVencido } = await controles.de(operador);
  const porId = new Map<string, ProductoParaVender>(productos.map((p) => [p.id, p]));
  const menus = await menusDe(dependencias, pedido);
  if (!pedido.precioEscrito) exigirPermisoDelPrecio(pedido, porId, menus);
  const calculadora = new CalculoDeLineas({
    controlaExistencias,
    hayProduccion: await hayProduccion(dependencias, pedido, productos),
    menus,
    precioEscrito: pedido.precioEscrito ?? false,
    topes: topesDe(pedido, { topeDeDescuentoSinPermiso, topeMaximoDeDescuento }),
  });
  return { calculo: calculadora.calcular(lineas, porId), sinExistencia, loteVencido };
}
