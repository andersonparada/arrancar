import type { RenglonDeCorreccionPedido } from '../../core/contratos/inventarios-correcciones.contratos.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import { SIN_DESTINO, type OrigenDelDocumento, type PlanDeDocumento, type RenglonDePlan } from './plan-de-documento.js';
import { BASE_DE_CORRECCION } from './rebaja.js';

/** La entrada del lote que se corrige. */
export interface EntradaPorCorregir {
  movimientoId: string;
  articuloId: string;
  loteId: string | null;
}

export interface PedidoDeCorreccion {
  origen: OrigenDelDocumento;
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  renglones: readonly RenglonDeCorreccionPedido[];
  entradas: readonly EntradaPorCorregir[];
}

const invalido = () => new DocumentoInvalido('La corrección de peso no cuadra con la entrada del lote.');

const magnitud = (numero: number): bigint => BigInt(Math.abs(numero));

function exigirQueSumeCero(renglones: readonly RenglonDeCorreccionPedido[]): void {
  const enteros = renglones.every((r) =>
    [r.diferencia, r.costoDeLaCantidadCentavos, r.parteCentavos].every(Number.isSafeInteger),
  );
  const suma = renglones.reduce((total, r) => total + r.parteCentavos + r.costoDeLaCantidadCentavos, 0);
  const signos = renglones.every((r) => r.diferencia * r.costoDeLaCantidadCentavos >= 0);
  if (!renglones.length || !enteros || !signos || suma !== 0) throw invalido();
}

function comunDe(entrada: EntradaPorCorregir) {
  return {
    articuloId: entrada.articuloId,
    loteId: entrada.loteId,
    cantidadEscrita: null,
    unidadEscritaId: null,
    movimientoDeOrigenId: entrada.movimientoId,
  };
}

function renglonesDe(
  pedidos: readonly RenglonDeCorreccionPedido[],
  entradas: ReadonlyMap<string, EntradaPorCorregir>,
): RenglonDePlan[] {
  const de = (r: RenglonDeCorreccionPedido) => comunDe(entradas.get(r.movimientoDeEntradaId)!);
  const deCantidad = (signo: 1 | -1): RenglonDePlan[] =>
    pedidos
      .filter((r) => r.diferencia * signo > 0)
      .map((r) => ({
        ...de(r),
        cantidad: magnitud(r.diferencia),
        costoTotal: magnitud(r.costoDeLaCantidadCentavos),
        sentido: signo > 0 ? 'entrada' : 'salida',
      }));
  const deValor: RenglonDePlan[] = pedidos.map((r) => ({
    ...de(r),
    cantidad: 0n,
    costoTotal: 0n,
    reparto: { base: BASE_DE_CORRECCION, parte: BigInt(r.parteCentavos) },
  }));
  return [...deCantidad(1), ...deValor, ...deCantidad(-1)];
}

/**
 * Los renglones en el orden en que el motor los aplica: lo que entra de más, el valor de cada entrada y lo que sale.
 * @throws DocumentoInvalido si no suma cero, repite una entrada o habla de una que no es del lote.
 */
export function planDeCorreccionDeProduccion(pedido: PedidoDeCorreccion): PlanDeDocumento {
  exigirQueSumeCero(pedido.renglones);
  const entradas = new Map(pedido.entradas.map((entrada) => [entrada.movimientoId, entrada]));
  const vistos = new Set(pedido.renglones.map((r) => r.movimientoDeEntradaId));
  if (vistos.size !== pedido.renglones.length || [...vistos].some((id) => !entradas.has(id))) throw invalido();
  return {
    ...SIN_DESTINO,
    clase: 'correccion_de_produccion',
    fecha: pedido.fecha,
    bodegaId: pedido.bodegaId,
    moduloDeOrigen: pedido.origen.modulo,
    documentoDeOrigenId: pedido.origen.documentoId,
    observaciones: pedido.observaciones,
    renglones: renglonesDe(pedido.renglones, entradas),
    avisos: [],
  };
}
