import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LoteRendido, ProductoRendido } from '../../../dominio/reportes/rendimiento-de-lote.js';
import { aDiezmilesimas } from '../../../dominio/reportes/reporte.js';
import type { DatosAjenosDeReportes, RenglonDeReporte } from '../../puertos/datos-ajenos-de-reportes.js';
import type { LoteAnotado } from '../../puertos/lotes-anotados.js';

/** Con cuántas unidades se mide una, sin perder decimales. */
const MUESTRA = 10_000;

interface Medida {
  /** Lo pedido en la unidad de la bodega, y en libras si se pesa; en diezmilésimas. */
  enBase: number;
  libras: number | null;
}

const clave = ({ articuloId, unidadId, cantidad }: RenglonDeReporte) => `${articuloId} ${unidadId} ${cantidad}`;

const muestra = (articuloId: string, unidadId: string | null = null): RenglonDeReporte => ({
  ...{ articuloId, unidadId, cantidad: String(MUESTRA) },
});

const usado = ({ articuloId, unidadId, usada }: LoteAnotado['consumos'][number]) => ({
  ...{ articuloId, unidadId, cantidad: usada },
});

const salido = ({ articuloId, enBase }: LoteAnotado['productos'][number]) => ({
  ...{ articuloId, unidadId: null, cantidad: enBase },
});

const pedidosDe = (lote: LoteAnotado): RenglonDeReporte[] => [
  ...lote.consumos.map(usado),
  ...lote.productos.map(salido),
  ...[lote.materiaId, ...lote.enLaReceta].map((id) => muestra(id)),
  ...(lote.principal ? [muestra(lote.principal.articuloId, lote.principal.unidadId)] : []),
];

type Medir = (renglon: RenglonDeReporte) => Medida;

/** Como en la ficha del lote: solo si toda la materia prima y todo lo que salió se pesan. */
function pesosDe(lote: LoteAnotado, medir: Medir): LoteRendido['pesos'] {
  const entradas = lote.consumos.map((consumo) => ({ ...medir(usado(consumo)), esBase: consumo.esBase }));
  const salidas = lote.productos.map((producto) => medir(salido(producto)).libras);
  const materia = entradas.filter((entrada) => entrada.esBase);
  const sinPeso = materia.some((m) => m.libras === null) || salidas.includes(null);
  if (!salidas.length || !materia.length || sinPeso) return null;
  const sumar = (libras: (number | null)[]) => libras.reduce<number>((total, una) => total + (una ?? 0), 0);
  return { entrada: sumar(entradas.map((e) => e.libras)), salida: sumar(salidas) };
}

/** Lo normal solo se compara si el lote se mide como la receta: las dos en peso, o las dos por unidad. */
function normalDe(lote: LoteAnotado, medir: Medir, enPeso: boolean): number | null {
  const recetaEnPeso = [lote.materiaId, ...lote.enLaReceta].every((id) => medir(muestra(id)).libras !== null);
  return lote.normal === null || recetaEnPeso !== enPeso ? null : Number(lote.normal);
}

function principalDe({ principal, productos }: LoteAnotado, medir: Medir): LoteRendido['principal'] {
  if (!principal) return null;
  const { articuloId, unidadId, nombre, unidad } = principal;
  const deUna = medir(muestra(articuloId, unidadId)).enBase;
  const enBase = productos.find((p) => p.articuloId === articuloId)?.enBase ?? '0';
  // En la unidad de la receta, aunque el lote se haya anotado en otra.
  return { nombre, unidad, salio: Math.round((aDiezmilesimas(enBase) * MUESTRA * 10_000) / deUna) };
}

function productoRendido(producto: LoteAnotado['productos'][number], medir: Medir): ProductoRendido {
  const { articuloId, nombre, unidad, costoCentavos, ventaCentavos } = producto;
  const enBase = aDiezmilesimas(producto.enBase);
  const [buena, danada] = [aDiezmilesimas(producto.buena), aDiezmilesimas(producto.danada)];
  const danadaEnBase = Math.round((enBase * danada) / (buena + danada));
  return {
    ...{ articuloId, nombre, unidad, costoCentavos, ventaCentavos },
    ...{ buena: enBase - danadaEnBase, danada: danadaEnBase, libras: medir(salido(producto)).libras },
  };
}

function rendido(lote: LoteAnotado, medir: Medir): LoteRendido {
  const { numero, fecha, recetaId, receta, unidad } = lote;
  const pesos = pesosDe(lote, medir);
  return {
    ...{ numero, fecha, recetaId, receta, unidad, pesos },
    preparada: aDiezmilesimas(lote.preparada),
    principal: principalDe(lote, medir),
    normal: normalDe(lote, medir, pesos !== null),
    productos: lote.productos.map((producto) => productoRendido(producto, medir)),
  };
}

/** Pregunta a Inventarios, de una vez, cuánto pesa y cuánto es en la bodega cada cosa de los lotes. */
export async function medirLotes(
  ajenos: DatosAjenosDeReportes,
  operador: Operador,
  lotes: readonly LoteAnotado[],
): Promise<LoteRendido[]> {
  const pedidos = [...new Map(lotes.flatMap(pedidosDe).map((pedido) => [clave(pedido), pedido])).values()];
  const medidos = pedidos.length ? await ajenos.medir(operador, pedidos) : [];
  const porClave = new Map(pedidos.map((pedido, i) => [clave(pedido), medidos[i]!]));
  const medir: Medir = (renglon) => {
    const { cantidadBase, masaEnLibras } = porClave.get(clave(renglon))!;
    const libras = masaEnLibras === null ? null : aDiezmilesimas(masaEnLibras);
    return { enBase: aDiezmilesimas(cantidadBase), libras };
  };
  return lotes.map((lote) => rendido(lote, medir));
}
