import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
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
function normalDe(lote: LoteAnotado, medir: Medir, enPeso: boolean): Pick<LoteRendido, 'normal' | 'sinNormal'> {
  if (lote.normal === null) return { normal: null, sinNormal: 'sin_normal' };
  const recetaEnPeso = [lote.materiaId, ...lote.enLaReceta].every((id) => medir(muestra(id)).libras !== null);
  return recetaEnPeso === enPeso ? { normal: Number(lote.normal) } : { normal: null, sinNormal: 'otra_medida' };
}

/** La muestra para pasar a la unidad de la receta un principal que se anotó en otra; nula si no hace falta. */
function muestraDelPrincipal({ principal, productos }: LoteAnotado): RenglonDeReporte | null {
  const producto = productos.find((p) => p.articuloId === principal?.articuloId);
  if (!principal || !producto || producto.unidadId === principal.unidadId) return null;
  return muestra(principal.articuloId, principal.unidadId);
}

/**
 * Lo que salió del principal en la unidad de la receta: lo anotado, si se anotó en ella; si no, por la conversión de
 * hoy (`deUna` es lo que vale la muestra), y nulo si el artículo ya no la tiene.
 */
function salioDe({ principal, productos }: LoteAnotado, deUna: number | null): number | null {
  const producto = productos.find((p) => p.articuloId === principal!.articuloId);
  if (!producto) return 0;
  if (producto.unidadId === principal!.unidadId) {
    return aDiezmilesimas(producto.buena) + aDiezmilesimas(producto.danada);
  }
  return deUna === null ? null : Math.round((aDiezmilesimas(producto.enBase) * MUESTRA * 10_000) / deUna);
}

function productoRendido(producto: LoteAnotado['productos'][number], medir: Medir): ProductoRendido {
  const { articuloId, nombre, unidad, clase, costoCentavos, ventaCentavos } = producto;
  const enBase = aDiezmilesimas(producto.enBase);
  const [buena, danada] = [aDiezmilesimas(producto.buena), aDiezmilesimas(producto.danada)];
  const danadaEnBase = Math.round((enBase * danada) / (buena + danada));
  return {
    ...{ articuloId, nombre, unidad, clase, costoCentavos, ventaCentavos },
    ...{ buena: enBase - danadaEnBase, danada: danadaEnBase, libras: medir(salido(producto)).libras },
  };
}

function rendido(lote: LoteAnotado, medir: Medir): LoteRendido {
  const { ordenId, numero, fecha, recetaId, receta, unidad } = lote;
  const pesos = pesosDe(lote, medir);
  return {
    ...{ ordenId, numero, fecha, recetaId, receta, unidad, pesos },
    preparada: aDiezmilesimas(lote.preparada),
    principal: null,
    ...normalDe(lote, medir, pesos !== null),
    productos: lote.productos.map((producto) => productoRendido(producto, medir)),
  };
}

const sinConversion = (error: unknown): boolean =>
  error instanceof Error && (error as { codigo?: string }).codigo === 'unidad_sin_conversion';

type Fuentes = { ajenos: DatosAjenosDeReportes; operador: Operador };

/** Lo que vale cada muestra en la unidad de la bodega; una por una, para que la que no se convierte no tumbe las demás. */
async function medirPrincipales({ ajenos, operador }: Fuentes, muestras: RenglonDeReporte[]) {
  const unicas = [...new Map(muestras.map((m) => [clave(m), m])).values()];
  const medidas = await unoPorUno(unicas, async (pedido) => {
    try {
      const [medido] = await ajenos.medir(operador, [pedido]);
      return [clave(pedido), aDiezmilesimas(medido!.cantidadBase)] as const;
    } catch (error) {
      if (!sinConversion(error)) throw error;
      return [clave(pedido), null] as const;
    }
  });
  return new Map(medidas);
}

/** Lo que rindió por unidad del principal solo hace falta en los lotes que no se miden en peso. */
async function conSusPrincipales(fuentes: Fuentes, anotados: readonly LoteAnotado[], lotes: LoteRendido[]) {
  const sinPeso = anotados.filter((anotado, i) => anotado.principal && !lotes[i]!.pesos);
  const muestras = sinPeso.map(muestraDelPrincipal).filter((m) => m !== null);
  const deUna = await medirPrincipales(fuentes, muestras);
  return lotes.map((lote, i): LoteRendido => {
    const anotado = anotados[i]!;
    if (!anotado.principal || lote.pesos) return lote;
    const pedido = muestraDelPrincipal(anotado);
    const { nombre, unidad } = anotado.principal;
    const salio = salioDe(anotado, pedido && deUna.get(clave(pedido))!);
    return { ...lote, principal: { nombre, unidad, salio } };
  });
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
  const medidosSinPrincipal = lotes.map((lote) => rendido(lote, medir));
  return conSusPrincipales({ ajenos, operador }, lotes, medidosSinPrincipal);
}
