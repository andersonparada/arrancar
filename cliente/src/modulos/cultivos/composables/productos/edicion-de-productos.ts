import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeProducto, PapelDeProducto, ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';

export const OPCIONES_DE_PAPEL: Record<PapelDeProducto, string> = {
  principal: 'Principal',
  coproducto: 'Coproducto',
  subproducto: 'Subproducto',
};

/** Qué significa cada papel, para que quien registra no tenga que adivinarlo. */
export const AYUDA_DE_PAPEL: Record<PapelDeProducto, string> = {
  principal: 'Lo que se cosecha y se vende (el tabaco curado, el maíz).',
  coproducto: 'Sale junto con el principal y también se vende (el frijol de la milpa). Pide su precio de referencia.',
  subproducto:
    'Sobra de la cosecha y vale poco (el rastrojo): su valor se resta del costo. Pide su precio de referencia.',
};

/** Un renglón de la ventana de productos; `llave` distingue los renglones nuevos de los que ya existían. */
export interface RenglonDeProducto {
  llave: number;
  articuloId: string | null;
  destinoId: string | null;
  papel: PapelDeProducto;
  precioDeReferencia: string;
  costosDeVentaEstimados: string;
  cuentaEnProduccion: boolean;
  mermaNormalPct: string;
}

/** La ventana de productos del cultivo mientras se edita. */
export interface EdicionDeProductos {
  abierta: boolean;
  renglones: RenglonDeProducto[];
}

export const PRODUCTOS_CERRADOS: EdicionDeProductos = { abierta: false, renglones: [] };

const renglonDe = (producto: ProductoDeCultivo, llave: number): RenglonDeProducto => ({
  llave,
  articuloId: producto.articuloId,
  destinoId: producto.destinoId,
  papel: producto.papel,
  precioDeReferencia: textoDeEdicion(producto.precioDeReferencia),
  costosDeVentaEstimados: textoDeEdicion(producto.costosDeVentaEstimados),
  cuentaEnProduccion: producto.cuentaEnProduccion,
  mermaNormalPct: textoDeEdicion(producto.mermaNormalPct),
});

/**
 * Quitar un producto que ya tiene cosechas en ciclos abiertos se permite, pero se avisa; `conRenta` es si la empresa
 * lleva Parcelas, sin la cual no se nombra la renta. Nulo si no se está quitando ninguno de esos.
 */
export function avisoDeProductosQuitados(
  productos: readonly ProductoDeCultivo[],
  renglones: readonly RenglonDeProducto[],
  conRenta: boolean,
): string | null {
  const quedan = new Set(renglones.map(({ articuloId }) => articuloId));
  const quitados = productos.filter((p) => p.conCosechasAbiertas && !quedan.has(p.articuloId));
  if (quitados.length === 0) return null;
  const nombres = [...new Set(quitados.map(({ articuloNombre }) => articuloNombre))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );
  const sigue = conRenta ? 'para la renta y el cierre' : 'para el cierre';
  return `${nombres.join(', ')}: hay cosechas en ciclos abiertos. Esas cosechas siguen contando ${sigue}.`;
}

/** La ventana abierta con los productos que el cultivo ya tiene (o con un renglón principal si no tiene). */
export function edicionDeProductos(productos: readonly ProductoDeCultivo[]): EdicionDeProductos {
  const renglones = productos.map(renglonDe);
  return { abierta: true, renglones: renglones.length ? renglones : [renglonNuevo([])] };
}

/** Un renglón en blanco: el primero es el principal; los siguientes, coproductos. */
export function renglonNuevo(existentes: readonly RenglonDeProducto[]): RenglonDeProducto {
  const llave = existentes.reduce((mayor, renglon) => Math.max(mayor, renglon.llave), -1) + 1;
  return {
    llave,
    articuloId: null,
    destinoId: null,
    papel: existentes.length === 0 ? 'principal' : 'coproducto',
    precioDeReferencia: '',
    costosDeVentaEstimados: '',
    cuentaEnProduccion: existentes.length === 0,
    mermaNormalPct: '',
  };
}

/** Cambia el papel; un subproducto no cuenta en la producción, así que se apaga y la ventana no deja prenderlo. */
export function conPapel(renglon: RenglonDeProducto, papel: PapelDeProducto): RenglonDeProducto {
  return { ...renglon, papel, cuentaEnProduccion: papel === 'subproducto' ? false : renglon.cuentaEnProduccion };
}

/** Los renglones a los que todavía les falta elegir el artículo, por su posición (para marcarlos en la ventana). */
export const renglonesSinArticulo = (renglones: readonly RenglonDeProducto[]): number[] =>
  renglones.flatMap((renglon, posicion) => (renglon.articuloId ? [] : [posicion]));

/** Lo que se manda al servidor: la lista completa, con lo vacío como `null`. Exige que todos tengan artículo. */
export function datosDeProductos(renglones: readonly RenglonDeProducto[]): DatosDeProducto[] {
  return renglones.map((renglon) => ({
    articuloId: renglon.articuloId ?? '',
    destinoId: renglon.destinoId,
    papel: renglon.papel,
    precioDeReferencia: textoONulo(renglon.precioDeReferencia),
    costosDeVentaEstimados: textoONulo(renglon.costosDeVentaEstimados),
    cuentaEnProduccion: renglon.cuentaEnProduccion,
    mermaNormalPct: textoONulo(renglon.mermaNormalPct),
  }));
}

/** Los errores de un renglón: el servidor los manda con la ruta `productos.<posición>.<campo>`. */
export function erroresDelRenglon(errores: Record<string, string>, posicion: number): Record<string, string> {
  const prefijo = `productos.${posicion}.`;
  return Object.fromEntries(
    Object.entries(errores)
      .filter(([campo]) => campo.startsWith(prefijo))
      .map(([campo, mensaje]) => [campo.slice(prefijo.length), mensaje]),
  );
}

/** Los errores que marcan «falta el artículo» en cada renglón que no lo tiene. */
export const erroresDeArticulosFaltantes = (renglones: readonly RenglonDeProducto[]): Record<string, string> =>
  Object.fromEntries(
    renglonesSinArticulo(renglones).map((posicion) => [`productos.${posicion}.articuloId`, 'Elija el artículo.']),
  );
