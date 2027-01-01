import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ArticuloParaReceta, UnidadParaReceta } from '../../servicios/catalogos.api';
import type { EdicionDeReceta } from './edicion-de-receta';

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro) => a.texto.localeCompare(b.texto, 'es');

/** Los artículos activos por nombre; el ya elegido se conserva aunque esté inactivo. */
export function opcionesDeArticulos(articulos: ArticuloParaReceta[], elegido: string | null): OpcionDeRegistro[] {
  return articulos
    .filter((a) => a.activo || a.id === elegido)
    .map((a) => ({ valor: a.id as string | null, texto: `${a.nombre} (${a.codigo})` }))
    .sort(porTexto);
}

/** En qué se puede escribir la cantidad: la unidad base, las de su misma magnitud y los empaques del artículo. */
export function unidadesDe(
  articulo: ArticuloParaReceta | undefined,
  unidades: UnidadParaReceta[],
  empaquesDelArticulo: { unidadId: string }[],
): OpcionDeRegistro[] {
  const base = unidades.find((u) => u.id === articulo?.unidadBaseId);
  if (!base) return [];
  const empaques = new Set(empaquesDelArticulo.map((c) => c.unidadId));
  const sirve = (u: UnidadParaReceta) =>
    u.id === base.id ||
    empaques.has(u.id) ||
    (u.activo && u.magnitud === base.magnitud && !!u.factorALaReferencia && !!base.factorALaReferencia);
  return unidades
    .filter(sirve)
    .map((u) => ({ valor: u.id as string | null, texto: u.nombre }))
    .sort(porTexto);
}

/** Sin precio se guarda el borrador, pero no se puede poner en uso. */
const sinPrecio = (edicion: EdicionDeReceta, porId: Map<string, ArticuloParaReceta>): string[] =>
  edicion.productos
    .filter((p) => p.articuloId && !p.precio)
    .map(
      (p) =>
        `Falta el precio de «${porId.get(p.articuloId!)?.nombre ?? 'un producto'}»: puede guardar sin publicar, ` +
        'pero para ponerla en uso hace falta.',
    );

/** Lo que conviene revisar antes de guardar; no impide guardar. */
export function avisosDeReceta(edicion: EdicionDeReceta, articulos: ArticuloParaReceta[], veCostos = false): string[] {
  const porId = new Map(articulos.map((a) => [a.id, a]));
  if (edicion.rinde === 'varios') return veCostos ? sinPrecio(edicion, porId) : [];
  return avisosDeUnProducto(edicion, porId);
}

function avisosDeUnProducto(edicion: EdicionDeReceta, porId: Map<string, ArticuloParaReceta>): string[] {
  const producto = porId.get(edicion.articuloId ?? '');
  const avisos: string[] = [];
  if (producto && !['producto_terminado', 'producto_en_proceso'].includes(producto.tipoDeInventario)) {
    avisos.push(`«${producto.nombre}» no está clasificado como producto terminado ni en proceso. Revise su ficha.`);
  }
  const suministro = edicion.renglones.some((r) =>
    r.articulos.some((a) => porId.get(a.articuloId ?? '')?.tipoDeInventario === 'suministros'),
  );
  if (suministro && Number(edicion.gastosIndirectos) > 0) {
    avisos.push('Si el gas u otro gasto ya va como ingrediente, no lo sume otra vez en «Gas y otros gastos».');
  }
  return avisos;
}
