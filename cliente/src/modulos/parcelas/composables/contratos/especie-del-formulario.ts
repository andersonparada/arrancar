import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ArticuloDeCatalogo, UnidadDeCatalogo } from '../../servicios/contratos.api';
import type { EdicionDeContrato } from './edicion-de-contrato';

/** El nombre de la unidad cabe en el texto del contrato hasta este largo; si no, se escribe su símbolo (igual que el servidor). */
const LARGO_DE_LA_UNIDAD = 30;

/** Lo que el contrato guardado ya tenía de Inventarios, para ofrecerlo aunque esté inactivo. */
export interface EleccionActual {
  id: string;
  nombre: string;
}

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');

/** Los registros activos por nombre, con «sin elegir» primero y el que el contrato ya tiene aunque no venga. */
export function opcionesConLaActual(
  activos: ReadonlyArray<{ id: string; nombre: string }>,
  actual: EleccionActual | null,
): OpcionDeRegistro[] {
  const faltante = actual && !activos.some(({ id }) => id === actual.id) ? actual : null;
  const lista = [
    ...activos.map(({ id, nombre }) => ({ id, nombre })),
    ...(faltante ? [{ id: faltante.id, nombre: `${faltante.nombre} (inactivo)` }] : []),
  ].sort(porNombre);
  return [{ valor: null, texto: 'Sin elegir' }, ...lista.map(({ id, nombre }) => ({ valor: id, texto: nombre }))];
}

/** El texto con que queda la unidad elegida. */
export const textoDeLaUnidad = ({ nombre, simbolo }: UnidadDeCatalogo): string =>
  (nombre.trim().length > LARGO_DE_LA_UNIDAD ? simbolo : nombre).trim();

/** Al elegir la unidad se escribe también su nombre, que es lo que dice el contrato. */
export function elegirUnidad(edicion: EdicionDeContrato, unidades: readonly UnidadDeCatalogo[]): void {
  const unidad = unidades.find(({ id }) => id === edicion.unidadDeEspecieId);
  if (unidad) edicion.unidadDeEspecie = textoDeLaUnidad(unidad);
}

interface Catalogo {
  articulos: readonly ArticuloDeCatalogo[];
  unidades: readonly UnidadDeCatalogo[];
}

/** El producto escrito se puede reemplazar si está vacío o si era el nombre del artículo elegido antes. */
function sePuedeProponer(producto: string, anterior: string | null, { articulos }: Catalogo): boolean {
  if (producto.trim() === '') return true;
  return articulos.some(({ id, nombre }) => id === anterior && nombre === producto);
}

/**
 * Al elegir el producto de Inventarios se propone su nombre y, si la renta es una cantidad y aún no hay unidad, la unidad
 * en que Inventarios lo cuenta. Lo escrito a mano no se pisa.
 */
export function proponerDesdeElArticulo(edicion: EdicionDeContrato, anterior: string | null, catalogo: Catalogo): void {
  const articulo = catalogo.articulos.find(({ id }) => id === edicion.articuloId);
  if (!articulo) return;
  if (sePuedeProponer(edicion.producto, anterior, catalogo)) edicion.producto = articulo.nombre;
  const sinUnidad = edicion.unidadDeEspecieId === null && edicion.unidadDeEspecie.trim() === '';
  if (edicion.formaDeRenta !== 'especie_cantidad' || !sinUnidad) return;
  if (!catalogo.unidades.some(({ id }) => id === articulo.unidadBaseId)) return;
  edicion.unidadDeEspecieId = articulo.unidadBaseId;
  elegirUnidad(edicion, catalogo.unidades);
}
