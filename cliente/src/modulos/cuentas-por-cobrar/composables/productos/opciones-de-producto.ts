import { normalizarTexto, type OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { ArticuloParaVender, ConceptoDeIngresoParaElegir } from '../../servicios/opciones-de-producto.api';
import type { Producto, TipoDeProducto } from '../../servicios/productos.api';
import { OPCIONES_DE_DESCARGA, OPCIONES_DE_TIPO } from './edicion-de-producto';

const porTexto = (a: { texto: string }, b: { texto: string }) => a.texto.localeCompare(b.texto, 'es');

/** Los registros activos (y el ya elegido, aunque se haya inactivado) como opciones, ordenadas por nombre. */
function opcionesOrdenadas<R extends { id: string; activo: boolean }>(
  registros: R[],
  elegido: string | null,
  texto: (registro: R) => string,
): OpcionBuscable<string | null>[] {
  const opciones = registros
    .filter((registro) => registro.activo || registro.id === elegido)
    .map((registro) => ({ valor: registro.id as string | null, texto: texto(registro) }))
    .sort(porTexto);
  return [{ valor: null, texto: 'Sin elegir' }, ...opciones];
}

/** Artículos de Inventarios para elegir, por «nombre (código)». */
export const opcionesDeArticulos = (articulos: ArticuloParaVender[], elegido: string | null) =>
  opcionesOrdenadas(articulos, elegido, (articulo) => `${articulo.nombre} (${articulo.codigo})`);

/** Conceptos de ingreso para elegir, por nombre. */
export const opcionesDeConceptos = (conceptos: ConceptoDeIngresoParaElegir[], elegido: string | null) =>
  opcionesOrdenadas(conceptos, elegido, (concepto) => concepto.nombre);

/**
 * Los productos que pueden ser componente de un combo: ni otro combo, ni el propio, ni uno inactivo (salvo el que ya es
 * componente de esta línea).
 */
export function opcionesDeComponentes(
  productos: Producto[],
  propio: string | null,
  elegido: string | null,
): OpcionBuscable<string | null>[] {
  const posibles = productos.filter((producto) => producto.tipo !== 'combo' && producto.id !== propio);
  return opcionesOrdenadas(posibles, elegido, (producto) => producto.nombre);
}

/** Lo que se escribe en el filtro de la lista de productos. */
export interface FiltroDeProductos {
  texto: string;
  tipo: TipoDeProducto | null;
  soloActivos: boolean;
}

/** Los productos que cumplen el filtro (por nombre, código o categoría), ordenados por nombre. */
export function filtrarProductos(productos: Producto[], filtro: FiltroDeProductos): Producto[] {
  const buscado = normalizarTexto(filtro.texto.trim());
  return productos
    .filter((producto) => !filtro.soloActivos || producto.activo)
    .filter((producto) => !filtro.tipo || producto.tipo === filtro.tipo)
    .filter(
      (producto) =>
        !buscado ||
        normalizarTexto([producto.nombre, producto.codigo, producto.categoriaDeVenta].join(' ')).includes(buscado),
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Los tipos que descargan existencia: sin control de existencias no se venden. */
const TIPOS_DE_INVENTARIOS: TipoDeProducto[] = ['articulo', 'platillo'];

/** Quién puede marcar un bien «No pasa por bodega». */
export const puedeVenderSinBodega = (sesion: { puede: (permiso: string) => boolean }): boolean =>
  sesion.puede('cuentas-por-cobrar.productos.vender-sin-control');

/**
 * Los tipos de producto que se pueden vender en la empresa (§24.2): sin control de existencias no se ofrecen artículo ni
 * platillo, y con control el bien sin existencia solo lo ofrece quien puede marcarlo «No pasa por bodega». Al editar se
 * conserva el tipo que ya tiene.
 */
export function tiposDisponibles(
  controla: boolean,
  actual: TipoDeProducto,
  puedeSinBodega = false,
): Record<string, string> {
  const tipos = Object.keys(OPCIONES_DE_TIPO) as TipoDeProducto[];
  const sirve = (tipo: TipoDeProducto) =>
    controla ? tipo !== 'bien_sin_existencia' || puedeSinBodega : !TIPOS_DE_INVENTARIOS.includes(tipo);
  return Object.fromEntries(
    tipos.filter((tipo) => tipo === actual || sirve(tipo)).map((tipo) => [tipo, OPCIONES_DE_TIPO[tipo]]),
  );
}

/** Las formas de descargar un platillo: la receta solo se ofrece con el módulo de producción (o si ya la tiene). */
export function descargasDisponibles(conProduccion: boolean, actual: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(OPCIONES_DE_DESCARGA).filter(
      ([clave]) => conProduccion || clave !== 'receta' || actual === 'receta',
    ),
  );
}

/** Lo que se puede registrar, para la lista vacía: sin existencias no se ofrece lo que sale de la bodega. */
export const ayudaSinProductos = (controla: boolean): string =>
  `Registre lo que vende: ${controla ? 'artículos de bodega, platillos, servicios' : 'servicios, bienes sin control de existencia'} o combos. También puede importarlos desde Excel.`;

/** Los tipos por los que se puede filtrar: los que se ofrecen y los de los productos ya guardados. */
export function tiposParaFiltrar(controla: boolean, guardados: readonly TipoDeProducto[]): Record<string, string> {
  const ofrecidos = guardados.reduce(
    (tipos, tipo) => ({ ...tipos, ...tiposDisponibles(controla, tipo) }),
    tiposDisponibles(controla, 'servicio'),
  );
  return ofrecidos;
}
