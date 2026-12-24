import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type {
  BodegaParaCosechar,
  CicloParaLabor,
  ProductoParaCosechar,
  UltimaBodegaDeCosecha,
} from '../../servicios/catalogos-de-cultivos.api';
import type { MetodoDeMedicion } from '../../servicios/cosechas.api';
import type { PapelDeProducto } from '../../servicios/productos-de-cultivo.api';
import { METODOS_DE_MEDICION } from './medicion-de-cosecha';

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro): number => a.texto.localeCompare(b.texto, 'es');

const NOMBRE_DEL_PAPEL: Record<PapelDeProducto, string> = {
  principal: 'principal',
  coproducto: 'coproducto',
  subproducto: 'subproducto',
};

/** Los métodos de medición, en el orden en que se usan. */
export const opcionesDeMetodo = (): OpcionDeRegistro[] => opcionesDeLista<MetodoDeMedicion>(METODOS_DE_MEDICION, false);

/** Los ciclos en curso por nombre: la cosecha es de una siembra ya hecha. */
export function opcionesDeCiclosParaCosecha(ciclos: CicloParaLabor[]): OpcionDeRegistro[] {
  const enCurso = ciclos.filter(({ estado }) => estado === 'en_curso');
  return [
    { valor: null, texto: 'Elija el ciclo' },
    ...enCurso.map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` })).sort(porTexto),
  ];
}

/** Los productos que se pueden cosechar, por nombre, con su papel a la vista. */
export function opcionesDeProductos(productos: ProductoParaCosechar[]): OpcionDeRegistro[] {
  return [
    { valor: null, texto: 'Elija el producto' },
    ...productos
      .map(({ articuloId, articuloNombre, papel }) => ({
        valor: articuloId,
        texto: `${articuloNombre} (${NOMBRE_DEL_PAPEL[papel]})`,
      }))
      .sort(porTexto),
  ];
}

/** El producto que se propone al abrir: el principal, si el cultivo tiene uno solo en ese destino. */
export function principalUnico(productos: ProductoParaCosechar[]): ProductoParaCosechar | null {
  const principales = productos.filter(({ papel }) => papel === 'principal');
  return principales.length === 1 ? (principales[0] ?? null) : null;
}

/** La merma normal que el cultivo da a un producto, para proponerla al elegirlo; vacío si no tiene. */
export const mermaPropuesta = (productos: ProductoParaCosechar[], articuloId: string | null): string =>
  productos.find((producto) => producto.articuloId === articuloId)?.mermaNormalPct ?? '';

/**
 * Pone el único principal y su merma en el primer renglón, si aún no tiene producto. La merma va aquí porque
 * `proponerMermas` no ve el cambio cuando el renglón nuevo de «Otra igual» repite la clave y el producto del anterior.
 */
export function proponerPrincipal(
  renglones: { articuloId: string | null; mermaNormalPct: string }[],
  productos: ProductoParaCosechar[],
): void {
  const [primero] = renglones;
  const principal = principalUnico(productos);
  if (!primero || primero.articuloId || !principal) return;
  primero.articuloId = principal.articuloId;
  primero.mermaNormalPct = mermaPropuesta(productos, principal.articuloId);
}

/**
 * Propone la merma del producto solo a los renglones que ya estaban y cambiaron de producto, siguiéndolos por su clave:
 * agregar, quitar o reordenar renglones no toca la merma que quien anota ya corrigió.
 */
export function proponerMermas(
  renglones: Array<{ clave: number; articuloId: string | null; mermaNormalPct: string }>,
  anteriores: Map<number, string | null>,
  productos: ProductoParaCosechar[],
): void {
  for (const renglon of renglones)
    if (anteriores.has(renglon.clave) && anteriores.get(renglon.clave) !== renglon.articuloId)
      renglon.mermaNormalPct = mermaPropuesta(productos, renglon.articuloId);
}

/** Lo que se le dice a quien cosecha y no tiene ninguna bodega en su alcance. */
export const AVISO_SIN_BODEGAS =
  'No tiene bodegas asignadas para recibir la cosecha; pida al administrador que le asigne una.';

/** Las bodegas de su alcance por nombre. */
export function opcionesDeBodegasParaCosechar(bodegas: BodegaParaCosechar[]): OpcionDeRegistro[] {
  return [
    { valor: null, texto: 'Elija la bodega' },
    ...bodegas.map(({ id, nombre }) => ({ valor: id, texto: nombre })).sort(porTexto),
  ];
}

/**
 * La bodega que se propone: la única que ve; si ve varias, la de su última cosecha de ese ciclo y producto (si todavía
 * la ve); si no hay anterior, ninguna.
 */
export function bodegaPropuesta(
  bodegas: BodegaParaCosechar[],
  ultimas: UltimaBodegaDeCosecha[],
  eleccion: { cicloId: string | null; articuloId: string | null },
): string | null {
  if (bodegas.length === 1) return bodegas[0]?.id ?? null;
  const anterior = ultimas.find(
    ({ cicloId, articuloId }) => cicloId === eleccion.cicloId && articuloId === eleccion.articuloId,
  );
  return anterior && bodegas.some(({ id }) => id === anterior.bodegaId) ? anterior.bodegaId : null;
}
