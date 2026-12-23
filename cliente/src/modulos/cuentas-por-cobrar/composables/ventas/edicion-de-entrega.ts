/** Entregar un pedido, sin Vue: cuánto falta, qué lotes se escogen y qué corregir antes de enviar. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ArticuloDelMostrador, LoteDelMostrador, ProductoDelMostrador } from '../../servicios/mostrador.api';
import type { Venta } from '../../servicios/ventas.api';
import { estaVencido, lotesVigentes } from '../lotes-vencidos';

/** Lo que ya entró del pedido: un cheque rechazado no cuenta. */
export function anticipado(venta: Pick<Venta, 'pagos'>): number {
  return venta.pagos
    .filter((pago) => pago.vigente && !pago.chequeRechazado)
    .reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0);
}

export const faltaPorCubrir = (venta: Pick<Venta, 'pagos' | 'total'>): number =>
  Math.max((aCentavos(venta.total) ?? 0) - anticipado(venta), 0);

export interface LineaConLote {
  lineaId: string;
  descripcion: string;
  cantidad: string;
  /** Los vigentes primero, en el orden en que vencen; los vencidos, al final y solo si se pueden autorizar. */
  lotes: (LoteDelMostrador & { vencido: boolean })[];
}

export interface CatalogoDeLaEntrega {
  /** La empresa deja sacar un lote vencido con la autorización de otra persona. */
  autoriza?: boolean;
  productos: readonly ProductoDelMostrador[];
  articulos: readonly ArticuloDelMostrador[];
  hoy: string;
}

/** Los lotes que se pueden elegir: los vigentes y, si la empresa deja autorizarlos, los vencidos al final. */
function lotesDeLaEntrega(lotes: readonly LoteDelMostrador[], { hoy, autoriza }: CatalogoDeLaEntrega) {
  const porVencer = [...lotes].sort((a, b) =>
    (a.fechaDeVencimiento ?? '9999').localeCompare(b.fechaDeVencimiento ?? '9999'),
  );
  const vigentes = lotesVigentes(porVencer, hoy);
  const vencidos = autoriza ? porVencer.filter((lote) => estaVencido(lote, hoy)) : [];
  return [
    ...vigentes.map((lote) => ({ ...lote, vencido: false })),
    ...vencidos.map((lote) => ({ ...lote, vencido: true })),
  ];
}

/** Las líneas que manejan lotes, con los que se pueden entregar. */
export function lineasConLote(venta: Pick<Venta, 'lineas'>, catalogo: CatalogoDeLaEntrega): LineaConLote[] {
  return venta.lineas.flatMap((linea) => {
    const producto = catalogo.productos.find((candidato) => candidato.id === linea.productoId);
    const articulo = catalogo.articulos.find((candidato) => candidato.articuloId === producto?.articuloId);
    if (producto?.descarga !== 'existencia' || !articulo?.manejaLotes) return [];
    const lotes = lotesDeLaEntrega(articulo.lotes, catalogo);
    return [{ lineaId: linea.id, descripcion: linea.descripcion, cantidad: linea.cantidad, lotes }];
  });
}

/** El primer lote sin vencer de cada línea; uno vencido nunca viene elegido. */
export const lotesPorOmision = (lineas: readonly LineaConLote[]): Record<string, string> =>
  Object.fromEntries(
    lineas.flatMap(({ lineaId, lotes }) => (lotes[0] && !lotes[0].vencido ? [[lineaId, lotes[0].id]] : [])),
  );

export const lotesPedidos = (lineas: readonly LineaConLote[], elegidos: Record<string, string>) =>
  lineas.flatMap(({ lineaId }) => (elegidos[lineaId] ? [{ lineaId, loteId: elegidos[lineaId] }] : []));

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
  elegidos: Record<string, string>;
  cobro?: CobroDeLaEntrega;
}

export function problemaDeLaEntrega(
  venta: Venta,
  { cobrado, lineas, elegidos, cobro }: CuentaDeLaEntrega,
): string | null {
  if (cobro?.impide) return cobro.aviso;
  const sinLote = lineas.find(({ lineaId }) => !elegidos[lineaId]);
  if (sinLote) return `Elija el lote de ${sinLote.descripcion}.`;
  return problemaDelCobrado(venta, cobrado);
}
