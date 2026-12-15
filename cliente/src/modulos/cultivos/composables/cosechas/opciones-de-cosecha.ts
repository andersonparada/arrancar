import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CicloParaLabor, ProductoParaCosechar } from '../../servicios/catalogos-de-cultivos.api';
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
