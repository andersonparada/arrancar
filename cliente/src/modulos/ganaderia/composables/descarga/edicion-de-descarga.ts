import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { DatosDeDescarga } from '../../servicios/aplicaciones.api';
import type { BodegaParaDescargar, ExistenciaParaDescargar } from '../../servicios/referencias-de-inventario.api';

/** Lo que se escribe para descontar de Inventarios al aplicar un producto: de qué bodega y cuánto por animal. */
export interface EdicionDeDescarga {
  bodegaId: string | null;
  cantidad: string;
  /** El lote de inventario del que sale, si el artículo maneja lotes. */
  loteId: string | null;
  /** Verdadero cuando el artículo en esa bodega maneja lotes: sin elegir uno no se puede descontar. */
  exigeLote: boolean;
}

export const descargaVacia = (): EdicionDeDescarga => ({
  bodegaId: null,
  cantidad: '',
  loteId: null,
  exigeLote: false,
});

const MAXIMO_DE_DECIMALES = 3;

const escrita = (texto: string): string => sinMiles(texto.trim());

/** La cantidad escrita, como número, si es mayor que cero y trae hasta tres decimales; si no, `null`. */
export function cantidadDeDescarga(texto: string): number | null {
  const limpia = escrita(texto);
  if (!/^\d+(\.\d+)?$/.test(limpia)) return null;
  const decimales = limpia.split('.')[1]?.length ?? 0;
  const numero = Number(limpia);
  return numero > 0 && decimales <= MAXIMO_DE_DECIMALES ? numero : null;
}

/** Indica si el operador empezó a llenar el descuento (con la bodega o la cantidad basta). */
export const hayDescarga = (descarga: EdicionDeDescarga): boolean =>
  descarga.bodegaId !== null || descarga.cantidad.trim() !== '';

/** Los errores por campo del descuento: sin nada escrito no hay descuento y no hay errores. */
export function erroresDeDescarga(descarga: EdicionDeDescarga): Record<string, string> {
  if (!hayDescarga(descarga)) return {};
  const errores: Record<string, string> = {};
  if (!descarga.bodegaId) errores.bodegaId = 'Elija la bodega de la que sale, o borre la cantidad.';
  if (cantidadDeDescarga(descarga.cantidad) === null)
    errores.cantidad = 'Escriba la cantidad como un número mayor que cero, con hasta 3 decimales, o quite la bodega.';
  if (descarga.bodegaId && descarga.exigeLote && !descarga.loteId)
    errores.loteId = 'Este artículo maneja lotes: elija de cuál lote sale.';
  return errores;
}

/** Lo que se manda al servidor; `null` si no hay descuento o aún no está completo. */
export function descargaParaEnviar(descarga: EdicionDeDescarga): DatosDeDescarga | null {
  if (!descarga.bodegaId || cantidadDeDescarga(descarga.cantidad) === null) return null;
  if (descarga.exigeLote && !descarga.loteId) return null;
  return {
    bodegaId: descarga.bodegaId,
    cantidad: escrita(descarga.cantidad),
    ...(descarga.exigeLote && descarga.loteId ? { loteId: descarga.loteId } : {}),
  };
}

/** La cantidad por animal multiplicada por los animales, sin errores de decimales (se calcula en milésimas). */
export function cantidadTotalDeDescarga(cantidadPorAnimal: string, animales: number): number | null {
  const cantidad = cantidadDeDescarga(cantidadPorAnimal);
  return cantidad === null ? null : (Math.round(cantidad * 1000) * animales) / 1000;
}

/** Las bodegas activas para elegir, por nombre. */
export function opcionesDeBodegasParaDescargar(bodegas: BodegaParaDescargar[]): OpcionDeRegistro[] {
  const ordenadas = bodegas
    .filter(({ activo }) => activo)
    .map(({ id, nombre }) => ({ valor: id, texto: nombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'No descontar de Inventarios' }, ...ordenadas];
}

/** Los lotes de inventario que tiene el artículo en la bodega, por código; vacío si no maneja lotes. */
export function lotesDelArticulo(
  existencias: ExistenciaParaDescargar[],
  articuloId: string | null,
): OpcionDeRegistro[] {
  return existencias
    .filter((fila) => fila.articuloId === articuloId && fila.loteId !== null)
    .map((fila) => ({
      valor: fila.loteId,
      texto: `${fila.loteCodigo ?? 'Sin código'}: hay ${Number(fila.cantidad)} ${fila.unidadBaseNombre}`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

/**
 * Lo que hay de un artículo en la bodega. Si maneja lotes, solo cuenta el lote elegido (`null` mientras no se elija
 * uno); si no, suma lo que hay. `null` si no hay nada.
 */
export function existenciaDelArticulo(
  existencias: ExistenciaParaDescargar[],
  articuloId: string | null,
  loteId: string | null = null,
): { cantidad: number; unidad: string } | null {
  const delArticulo = existencias.filter((fila) => fila.articuloId === articuloId);
  const filas = delArticulo.some((fila) => fila.loteId !== null)
    ? delArticulo.filter((fila) => fila.loteId === loteId)
    : delArticulo;
  const primera = filas[0];
  if (!primera) return null;
  return { cantidad: filas.reduce((suma, fila) => suma + Number(fila.cantidad), 0), unidad: primera.unidadBaseNombre };
}

/** Lo que se le dice al operador antes de aplicar: cuánto sale de Inventarios y de qué bodega; vacío si no hay descuento. */
export function textoDeDescuento(
  descarga: EdicionDeDescarga,
  datos: { animales: number; bodega: string | null; unidad: string | null; lote?: string | null },
): string {
  const total = cantidadTotalDeDescarga(descarga.cantidad, datos.animales);
  if (!descarga.bodegaId || total === null) return '';
  const unidad = datos.unidad ? ` ${datos.unidad}` : '';
  const donde = datos.bodega ? ` de la bodega «${datos.bodega}»` : ' de la bodega elegida';
  const lote = datos.lote ? `, lote ${datos.lote},` : '';
  return `Se descontarán ${total}${unidad}${donde}${lote} de Inventarios.`;
}
