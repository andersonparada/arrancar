/** Entregar un pedido, sin Vue: cuánto falta, qué lotes se escogen y qué corregir antes de enviar. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ArticuloDelMostrador, ProductoDelMostrador } from '../../servicios/mostrador.api';
import type { EntregaPedida, Venta } from '../../servicios/ventas.api';
import { cantidadEnDiezmilesimas } from '../edicion-de-venta';
import {
  ajustarParte,
  apartar,
  problemaDeParte,
  type EleccionDeLotes,
  type ParteConLote,
  type ReglasDeLotes,
} from '../lotes-de-la-linea';
import { tomasDe } from '../por-descargar/reparto-de-lotes';

/** Lo que ya entró del pedido: un cheque rechazado no cuenta. */
export function anticipado(venta: Pick<Venta, 'pagos'>): number {
  return venta.pagos
    .filter((pago) => pago.vigente && !pago.chequeRechazado)
    .reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0);
}

export const faltaPorCubrir = (venta: Pick<Venta, 'pagos' | 'total'>): number =>
  Math.max((aCentavos(venta.total) ?? 0) - anticipado(venta), 0);

/** Una línea del pedido que sale de un artículo con lotes. */
export interface LineaConLote extends ParteConLote {
  lineaId: string;
}

export interface CatalogoDeLaEntrega {
  /** La empresa deja sacar un lote vencido con la autorización de otra persona. */
  autoriza?: boolean;
  sinExistencia?: ReglasDeLotes['sinExistencia'];
  productos: readonly ProductoDelMostrador[];
  articulos: readonly ArticuloDelMostrador[];
  hoy: string;
  conCultivos?: boolean;
}

export const reglasDeLaEntrega = (catalogo: CatalogoDeLaEntrega): ReglasDeLotes => {
  const { hoy, autoriza, sinExistencia, conCultivos } = catalogo;
  return { hoy, autoriza: !!autoriza, sinExistencia: sinExistencia ?? 'bloquear', conCultivos };
};

/** Las líneas que manejan lotes, con lo que hay de cada uno. */
export function lineasConLote(venta: Pick<Venta, 'lineas'>, catalogo: CatalogoDeLaEntrega): LineaConLote[] {
  return venta.lineas.flatMap((linea) => {
    const producto = catalogo.productos.find((candidato) => candidato.id === linea.productoId);
    const articulo = catalogo.articulos.find((candidato) => candidato.articuloId === producto?.articuloId);
    if (producto?.descarga !== 'existencia' || !articulo?.manejaLotes) return [];
    const lotes = [...articulo.lotes].sort((a, b) =>
      (a.fechaDeVencimiento ?? '9999').localeCompare(b.fechaDeVencimiento ?? '9999'),
    );
    const cantidad = cantidadEnDiezmilesimas(linea.cantidad) ?? 0;
    const { id: lineaId, productoId, descripcion: nombre } = linea;
    return [{ lineaId, productoId, nombre, unidad: articulo.unidad, cantidad, lotes }];
  });
}

/** Lo elegido en cada línea del pedido, por su id. */
export type ElegidosDeLaEntrega = Record<string, EleccionDeLotes>;

/** Lo de la persona, o lo que se propone: cada línea descuenta de lo que se le propone a la siguiente. */
export function resolverLotes(
  lineas: readonly LineaConLote[],
  elegidos: ElegidosDeLaEntrega,
  reglas: ReglasDeLotes,
): ElegidosDeLaEntrega {
  const usado = new Map<string, number>();
  return Object.fromEntries(
    lineas.map((linea) => {
      const eleccion = ajustarParte(linea, reglas, { previa: elegidos[linea.lineaId], usado });
      apartar(usado, eleccion);
      return [linea.lineaId, eleccion];
    }),
  );
}

export function lotesPedidos(
  lineas: readonly LineaConLote[],
  elegidos: ElegidosDeLaEntrega,
): Pick<EntregaPedida, 'lotes' | 'lotesPorRegistrar'> {
  const fuera = lineas.filter(({ lineaId }) => elegidos[lineaId]?.fueraDeLista).map(({ lineaId }) => lineaId);
  const lotes = lineas.flatMap(({ lineaId }) => {
    const eleccion = elegidos[lineaId];
    if (!eleccion || eleccion.fueraDeLista) return [];
    return tomasDe(eleccion.reparto).map((toma) => ({ lineaId, ...toma }));
  });
  return { lotes, ...(fuera.length > 0 ? { lotesPorRegistrar: fuera } : {}) };
}

/** Si al entregar se cobra algo: nunca al crédito, ni cuando ya está todo pagado. */
export const seCobraAlEntregar = (venta: Pick<Venta, 'condicion' | 'pagos' | 'total'>): boolean =>
  venta.condicion !== 'credito' && faltaPorCubrir(venta) > 0;

/** El mismo texto con que el servidor rechaza el cobro. */
export const SIN_PERMISO_PARA_COBRAR =
  'Cobrar este pedido en la venta directa, sin turno, exige un permiso especial. Pida a alguien con ese permiso que lo entregue y lo cobre';

export interface PermisosDeLaEntrega {
  /** `ventas.vender-sin-turno`. */
  cobrarSinTurno: boolean;
  /** Cartera y crédito encendidos, y `ventas.credito`. */
  fiar: boolean;
}

export interface CobroDeLaEntrega {
  seCobra: boolean;
  /** Por qué no se puede cobrar aquí; se dice al abrir la entrega. */
  aviso: string | null;
  /** Además, no se puede confirmar: tampoco cabe dejarlo debiendo. */
  impide: boolean;
}

/** En la venta directa (sin turno) recibir dinero pide un permiso; sin él, un mixto aún se puede fiar. */
export function cobroAlEntregar(
  venta: Pick<Venta, 'condicion' | 'pagos' | 'total' | 'turnoId'>,
  { cobrarSinTurno, fiar }: PermisosDeLaEntrega,
): CobroDeLaEntrega {
  const seCobra = seCobraAlEntregar(venta);
  if (!seCobra || venta.turnoId !== null || cobrarSinTurno) return { seCobra, aviso: null, impide: false };
  return { seCobra: false, aviso: SIN_PERMISO_PARA_COBRAR, impide: venta.condicion === 'contado' || !fiar };
}

/** Lo que propone cobrar la entrega: lo que falta; en mixto nada, porque se escribe solo lo que el cliente paga hoy. */
export const propuestaDeCobro = (venta: Pick<Venta, 'condicion' | 'pagos' | 'total'>): number =>
  seCobraAlEntregar(venta) && venta.condicion !== 'mixto' ? faltaPorCubrir(venta) : 0;

/** El botón de entregar dice cuánto se cobra al tocarlo. */
export function textoDeEntregar(venta: Pick<Venta, 'condicion' | 'pagos' | 'total'>, cobrado: number): string {
  if (!seCobraAlEntregar(venta)) return 'Entregar el pedido';
  const monto = venta.condicion === 'contado' ? faltaPorCubrir(venta) : cobrado;
  return monto > 0 ? `Entregar y cobrar ${formatearMonto(centavosATexto(monto))}` : 'Entregar sin cobrar';
}

function problemaDelCobrado(venta: Venta, cobrado: number): string | null {
  const falta = faltaPorCubrir(venta);
  if (venta.condicion === 'contado' && cobrado !== falta) return 'Cobre exactamente lo que falta del pedido.';
  return cobrado > falta ? 'Lo que cobra pasa de lo que falta del pedido.' : null;
}

export interface CuentaDeLaEntrega {
  cobrado: number;
  lineas: LineaConLote[];
  elegidos: ElegidosDeLaEntrega;
  reglas: ReglasDeLotes;
  cobro?: CobroDeLaEntrega;
}

export function problemaDeLaEntrega(
  venta: Venta,
  { cobrado, lineas, elegidos, reglas, cobro }: CuentaDeLaEntrega,
): string | null {
  if (cobro?.impide) return cobro.aviso;
  for (const linea of lineas) {
    const problema = problemaDeParte(linea, elegidos[linea.lineaId], reglas);
    if (problema) return problema;
  }
  return problemaDelCobrado(venta, cobrado);
}
