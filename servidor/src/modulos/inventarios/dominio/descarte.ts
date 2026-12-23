import type { CausaDeDescarteDeCompra } from '../../core/contratos/libro-de-compras-inventario.contratos.js';
import {
  CausaDeDescarteNoAplica,
  CausaDeDescarteObligatoria,
  MotivoDeDescarteInvalido,
} from './errores-de-recepcion.js';
import { esCompraAnterior, type LineaDeCompra } from './linea-de-compra.js';

/** El motivo que se guarda: recortado, obligatorio y de hasta 300 caracteres (como la columna). */
export function motivoDeDescarteValido(motivo: string): string {
  const limpio = motivo.trim();
  if (!limpio || limpio.length > 300) throw new MotivoDeDescarteInvalido();
  return limpio;
}

/** La causa que la empresa trae marcada en una compra anterior; `ninguna` obliga a elegir. */
export type CausaPropuesta = CausaDeDescarteDeCompra | 'ninguna';

export interface CausaPedida {
  pedida: CausaDeDescarteDeCompra | null;
  propuesta: CausaPropuesta;
}

type LineaConCausa = Pick<LineaDeCompra, 'esInventario' | 'fechaEmision'>;

/** En una compra que no es anterior (o en la que no se admite causa) solo vale «ya estaba contada». */
function causaSinObligacion(pedida: CausaDeDescarteDeCompra | null, admite: boolean) {
  if (pedida !== null && (!admite || pedida === 'gasto')) throw new CausaDeDescarteNoAplica();
  return pedida;
}

/**
 * La causa que queda en el descarte. Decide si el bien estaba en el saldo inicial: en una compra anterior al inicio es
 * obligatoria (la pedida o la propuesta); en una posterior solo se puede decir que ya estaba contada; una nota sin
 * marca y una empresa sin fecha de inicio no la llevan.
 * @throws CausaDeDescarteObligatoria si falta y la empresa no propone ninguna.
 * @throws CausaDeDescarteNoAplica si la línea no admite la que llega.
 */
export function causaDelDescarte(
  { linea, fechaDeInicio }: { linea: LineaConCausa; fechaDeInicio: string | null },
  { pedida, propuesta }: CausaPedida,
): CausaDeDescarteDeCompra | null {
  const admite = linea.esInventario && fechaDeInicio !== null;
  if (!admite || !esCompraAnterior(linea, fechaDeInicio)) return causaSinObligacion(pedida, admite);
  if (pedida !== null) return pedida;
  if (propuesta === 'ninguna') throw new CausaDeDescarteObligatoria();
  return propuesta;
}
