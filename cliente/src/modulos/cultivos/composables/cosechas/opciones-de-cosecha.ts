import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';
import type { MetodoDeMedicion } from '../../servicios/cosechas.api';
import type { PapelDeProducto, ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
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

/** Los productos del cultivo que el ciclo da: los de su destino y los que no tienen destino, sin repetir el artículo. */
export function productosDelDestino(productos: ProductoDeCultivo[], destinoId: string | null): ProductoDeCultivo[] {
  const vistos = new Set<string>();
  return productos
    .filter((producto) => producto.destinoId === null || producto.destinoId === destinoId)
    .filter((producto) => !vistos.has(producto.articuloId) && !!vistos.add(producto.articuloId));
}

/** Los productos que se pueden cosechar, por nombre, con su papel a la vista. */
export function opcionesDeProductos(productos: ProductoDeCultivo[]): OpcionDeRegistro[] {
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
export function principalUnico(productos: ProductoDeCultivo[]): ProductoDeCultivo | null {
  const principales = productos.filter(({ papel }) => papel === 'principal');
  return principales.length === 1 ? (principales[0] ?? null) : null;
}

/** La merma normal que el cultivo da a un producto, para proponerla al elegirlo; vacío si no tiene. */
export const mermaPropuesta = (productos: ProductoDeCultivo[], articuloId: string | null): string =>
  productos.find((producto) => producto.articuloId === articuloId)?.mermaNormalPct ?? '';
