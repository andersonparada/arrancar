import type { Articulo, Lote } from '../../servicios/articulos.api';
import type { LineaDeConteo } from '../../servicios/conteos.api';
import { claveDeLinea } from './lineas-de-conteo';

/** Del artículo leído solo lo que hace falta para contar un lote que no está en la lista. */
export interface ArticuloLeido {
  id: string;
  codigo: string;
  nombre: string;
  unidadBaseNombre: string;
}

/** El artículo cuyo código o código de barras es exactamente el leído (sin importar mayúsculas). */
export function articuloDelCodigo(articulos: Articulo[], codigo: string): Articulo | null {
  const buscado = codigo.trim().toLowerCase();
  if (!buscado) return null;
  const hallado = articulos.find(
    (a) => a.codigo.toLowerCase() === buscado || (a.codigoDeBarras ?? '').toLowerCase() === buscado,
  );
  return hallado ?? null;
}

/** El artículo leído, tomado de una de sus líneas del conteo. */
export const articuloDeLaLinea = (linea: LineaDeConteo): ArticuloLeido => ({
  id: linea.articuloId,
  codigo: linea.articuloCodigo,
  nombre: linea.articuloNombre,
  unidadBaseNombre: linea.unidadBaseNombre,
});

/** La línea del conteo para ese lote; si el lote no estaba en la lista, una línea nueva sin contar y con existencia 0. */
export function lineaDelLote(articulo: ArticuloLeido, lote: Lote, lineas: LineaDeConteo[]): LineaDeConteo {
  const nueva: LineaDeConteo = {
    articuloId: articulo.id,
    articuloCodigo: articulo.codigo,
    articuloCodigoDeBarras: null,
    articuloNombre: articulo.nombre,
    loteId: lote.id,
    loteCodigo: lote.codigo,
    unidadBaseNombre: articulo.unidadBaseNombre,
    existenciaTeorica: '0',
    existenciaAlCerrar: null,
    contado: null,
    diferencia: null,
    leidoPorCodigo: false,
    observacion: null,
  };
  return lineas.find((linea) => claveDeLinea(linea) === claveDeLinea(nueva)) ?? nueva;
}

const sinAcentos = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Los lotes que coinciden con lo escrito, por código. */
export function filtrarLotes(lotes: Lote[], texto: string): Lote[] {
  const buscado = sinAcentos(texto.trim());
  return lotes
    .filter((lote) => !buscado || sinAcentos(lote.codigo).includes(buscado))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'));
}
