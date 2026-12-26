import { VentaInvalida } from './errores-de-ventas.js';
import { renglonesPorLote, type TomaDeLote } from './lotes-vencidos.js';
import type { DescargaDeProducto } from './producto.js';

/** Lo que se toma de un lote; `productoId` dice de qué componente de un combo, y sin él es del producto de la línea. */
export interface LotePedido extends TomaDeLote {
  productoId?: string | null;
}

/** Los lotes que trae una línea pedida: uno solo para todo, o repartidos, o «el lote no está en la lista». */
export interface LotesPedidos {
  loteId?: string | null;
  lotes?: readonly LotePedido[];
  /** Los productos (la línea o los componentes de su combo) cuyo lote se elegirá al descargar. */
  lotesPorRegistrar?: readonly string[];
}

export interface LotesDeFila {
  lotes: TomaDeLote[];
  lotePorRegistrar: boolean;
}

interface Fila {
  productoId: string;
  descripcion: string;
  descarga: DescargaDeProducto;
  cantidad: string;
}

/** `loteId` es lo mismo que un solo lote por toda la cantidad del producto de la línea. */
function tomasPedidas(pedido: LotesPedidos, linea: Fila): readonly LotePedido[] {
  const { loteId, lotes = [] } = pedido;
  if (!loteId) return lotes;
  if (lotes.length > 0) throw new VentaInvalida(`«${linea.descripcion}»: indique el lote o su reparto, no ambos.`);
  return [{ loteId, cantidad: linea.cantidad }];
}

function lotesDeFila(fila: Fila, tomas: readonly TomaDeLote[], lotePorRegistrar: boolean): LotesDeFila {
  if (tomas.length === 0) return { lotes: [], lotePorRegistrar };
  if (lotePorRegistrar) {
    throw new VentaInvalida(`«${fila.descripcion}»: o elige sus lotes o marca que el lote no está en la lista.`);
  }
  renglonesPorLote(fila.cantidad, tomas);
  return { lotes: tomas.map(({ loteId, cantidad }) => ({ loteId, cantidad })), lotePorRegistrar };
}

/**
 * Reparte los lotes pedidos entre las filas de una línea (ella y, si es combo, sus componentes). Solo lo que sale de la
 * bodega lleva lote y cada reparto suma exactamente lo vendido: el servidor no reparte por su cuenta.
 * @throws VentaInvalida si un lote es de algo que no lleva lote.
 * @throws RepartoDeLotesIncorrecto
 */
export function lotesDeLasFilas(pedido: LotesPedidos, filas: readonly Fila[]): LotesDeFila[] {
  const linea = filas[0]!;
  const tomas = tomasPedidas(pedido, linea).map((toma) => ({
    ...toma,
    productoId: toma.productoId ?? linea.productoId,
  }));
  const porRegistrar = pedido.lotesPorRegistrar ?? [];
  const conLote = new Set(filas.filter((f) => f.descarga === 'existencia').map((f) => f.productoId));
  const nombrados = [...tomas.map((toma) => toma.productoId), ...porRegistrar];
  if (nombrados.some((id) => !conLote.has(id))) throw new VentaInvalida(`«${linea.descripcion}» no lleva lote.`);
  return filas.map((fila) => {
    const delProducto = tomas.filter((toma) => toma.productoId === fila.productoId);
    return lotesDeFila(fila, delProducto, porRegistrar.includes(fila.productoId));
  });
}
