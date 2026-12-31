/**
 * Lo que el mostrador muestra de la existencia: qué se ofrece, qué no se puede sumar y por qué, y qué avisar en la
 * venta. Solo interpreta lo que el servidor declaró (`sinExistencia`, `problema`, disponibles); la venta la decide él.
 */
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { ArticuloDelMostrador, ExistenciasDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import { lotesVigentes, SOLO_QUEDA_VENCIDO } from './lotes-vencidos';

export interface EstadoDeProducto {
  /** No se ofrece: la empresa no controla existencias y el producto las descarga. */
  oculto: boolean;
  /** Se ve, pero no se puede sumar: qué hacer para venderlo. */
  bloqueo: string | null;
  nota: string | null;
  alerta: boolean;
  /** Solo lo detiene la existencia: tomándolo como pedido sí se puede sumar. */
  admitePedido?: boolean;
}

export type Catalogo = ReadonlyMap<string, ProductoDelMostrador>;

export interface Requisito {
  productoId: string;
  articuloId: string;
  /** Cuánto del artículo lleva cada unidad vendida. */
  porUnidad: number;
}

const LIBRE: EstadoDeProducto = { oculto: false, bloqueo: null, nota: null, alerta: false };
const bloqueado = (bloqueo: string): EstadoDeProducto => ({ ...LIBRE, bloqueo, alerta: true });

/** La existencia o el lote detienen una venta, pero en un pedido son solo información: se revisan al entregar. */
const faltaExistencia = (motivo: string, esPedido: boolean): EstadoDeProducto =>
  esPedido ? { ...LIBRE, nota: motivo, alerta: true } : { ...bloqueado(motivo), admitePedido: true };

export const catalogoDe = (productos: readonly ProductoDelMostrador[]): Catalogo =>
  new Map(productos.map((producto) => [producto.id, producto]));

/** El producto y, si es combo, sus componentes. */
function partesDe(producto: ProductoDelMostrador, catalogo: Catalogo) {
  const componentes = producto.componentes.flatMap(({ productoId, cantidad }) => {
    const parte = catalogo.get(productoId);
    return parte ? [{ producto: parte, porUnidad: Number(cantidad) }] : [];
  });
  return [{ producto, porUnidad: 1 }, ...componentes];
}

/** Los artículos que salen de la bodega al vender una unidad. */
export const requisitosDe = (producto: ProductoDelMostrador, catalogo: Catalogo): Requisito[] =>
  partesDe(producto, catalogo).flatMap(({ producto: parte, porUnidad }) =>
    parte.descarga === 'existencia' && parte.articuloId
      ? [{ productoId: parte.id, articuloId: parte.articuloId, porUnidad }]
      : [],
  );

export const articuloDe = (existencias: ExistenciasDelMostrador, articuloId: string): ArticuloDelMostrador | null =>
  existencias.articulos.find((articulo) => articulo.articuloId === articuloId) ?? null;

/** Lo que se puede vender de un artículo: en los que llevan lotes, lo vencido no cuenta. */
export function hayDe(existencias: ExistenciasDelMostrador, articuloId: string): number {
  const articulo = articuloDe(existencias, articuloId);
  if (!articulo?.manejaLotes) return Number(articulo?.disponible ?? 0);
  const vigentes = lotesVigentes(articulo.lotes, existencias.hoy);
  const suma = vigentes.reduce((total, lote) => total + Number(lote.disponible), 0);
  return Math.round(suma * 10_000) / 10_000;
}

const PROBLEMAS = {
  caja_sin_bodega: 'La caja no tiene bodega: la asigna quien administra la cuenta, en Cajas.',
  usuario_sin_bodega_de_la_caja: 'No tiene acceso a la bodega de la caja.',
};

function bloqueoDelArticulo(
  { lotes }: ArticuloDelMostrador,
  { hoy, loteVencido, sinExistencia }: ExistenciasDelMostrador,
): string | null {
  // Sin ningún lote, «el lote no está en la lista» deja venderlo si la empresa permite descargar después.
  if (lotes.length === 0) return sinExistencia === 'bloquear' ? 'No hay lotes con existencia.' : null;
  return lotesVigentes(lotes, hoy).length === 0 && loteVencido !== 'autorizar' ? SOLO_QUEDA_VENCIDO : null;
}

function bloqueoPorLotes(requisitos: Requisito[], existencias: ExistenciasDelMostrador): string | null {
  for (const requisito of requisitos) {
    const articulo = articuloDe(existencias, requisito.articuloId);
    const bloqueo = articulo?.manejaLotes ? bloqueoDelArticulo(articulo, existencias) : null;
    if (bloqueo) return bloqueo;
  }
  return null;
}

/** Con `autorizar`: lo único que queda de algún artículo con lotes está vencido. */
function soloHayVencidos(requisitos: Requisito[], existencias: ExistenciasDelMostrador): boolean {
  return requisitos.some((r) => {
    const articulo = articuloDe(existencias, r.articuloId);
    return !!articulo?.manejaLotes && articulo.lotes.length > 0 && hayDe(existencias, r.articuloId) === 0;
  });
}

/** Lo que se hace al momento no tiene existencia propia: sus ingredientes los revisa el servidor al cobrar. */
const SE_PREPARA: EstadoDeProducto = { ...LIBRE, nota: 'Se prepara al momento' };

interface Contexto {
  producto: ProductoDelMostrador;
  requisitos: Requisito[];
  existencias: ExistenciasDelMostrador;
  esPedido: boolean;
}

/** «(apartado como pérdida por aprobar: 2 u)»: por qué hay menos de lo que se ve en la bodega. */
function porLoApartado({ requisitos, existencias }: Contexto): string {
  const partes = requisitos.flatMap(({ articuloId }) => {
    const { apartado, unidad } = articuloDe(existencias, articuloId) ?? {};
    return Number(apartado ?? 0) > 0 ? [formatearCantidadDeInventario(Number(apartado), unidad)] : [];
  });
  return partes.length === 0 ? '' : ` (apartado como pérdida por aprobar: ${partes.join(' y ')})`;
}

/** «12 lb disponibles», o para un combo cuántos combos alcanzan. */
function estadoPorExistencia(contexto: Contexto): EstadoDeProducto {
  const { producto, requisitos, existencias, esPedido } = contexto;
  const apartado = porLoApartado(contexto);
  const razon = Math.min(...requisitos.map((r) => hayDe(existencias, r.articuloId) / r.porUnidad));
  // Cuatro decimales, como el inventario: de 0.3 alcanzan 3 de 0.1, no 2.
  const alcanza = Math.round(razon * 10_000) / 10_000;
  if (alcanza <= 0 || (producto.tipo === 'combo' && alcanza < 1)) {
    if (existencias.sinExistencia === 'bloquear') return faltaExistencia(`Sin existencia${apartado}.`, esPedido);
    return { ...LIBRE, nota: `Sin existencia${apartado}: quedará por descargar`, alerta: true };
  }
  if (producto.tipo === 'combo') return { ...LIBRE, nota: `Alcanza para ${Math.floor(alcanza)}${apartado}` };
  const unidad = articuloDe(existencias, requisitos[0]!.articuloId)?.unidad;
  return { ...LIBRE, nota: `Hay ${formatearCantidadDeInventario(alcanza, unidad)}${apartado}` };
}

/** Lo que impide venderlo antes de mirar cuánto hay; nulo si hay que mirar la existencia. */
function estadoPorClase(partes: ProductoDelMostrador[], conRecetas: boolean): EstadoDeProducto | null {
  if (partes.some((parte) => parte.tipo === 'bien_sin_existencia' && !parte.fueraDeBodega)) {
    return bloqueado(
      'Falta decir de dónde sale: vincúlelo a un artículo de bodega o márquelo “No pasa por bodega” en Productos.',
    );
  }
  return !conRecetas && partes.some((parte) => parte.descarga === 'receta') ? { ...LIBRE, oculto: true } : null;
}

function estadoConControl(
  contexto: Omit<Contexto, 'requisitos'> & { catalogo: Catalogo; conRecetas: boolean },
): EstadoDeProducto {
  const { producto, catalogo, existencias, esPedido, conRecetas } = contexto;
  const partes = partesDe(producto, catalogo).map((parte) => parte.producto);
  const porClase = estadoPorClase(partes, conRecetas);
  if (porClase) return porClase;
  const requisitos = requisitosDe(producto, catalogo);
  const seHace = partes.some((parte) => parte.descarga === 'receta');
  if (requisitos.length === 0 && !seHace) return LIBRE;
  if (existencias.problema) return faltaExistencia(PROBLEMAS[existencias.problema], esPedido);
  if (requisitos.length === 0) return SE_PREPARA;
  const porLotes = bloqueoPorLotes(requisitos, existencias);
  if (porLotes) return faltaExistencia(porLotes, esPedido);
  if (soloHayVencidos(requisitos, existencias)) {
    return { ...LIBRE, nota: 'Solo hay lotes vencidos: pide autorización', alerta: true };
  }
  return estadoPorExistencia({ producto, requisitos, existencias, esPedido });
}

/** Cómo se ofrece un producto; sin datos de existencia todavía, se ofrece tal cual y el servidor decide. */
export function estadoDeProducto(
  producto: ProductoDelMostrador,
  catalogo: Catalogo,
  puesto: { existencias: ExistenciasDelMostrador | null; esPedido?: boolean; conRecetas?: boolean },
): EstadoDeProducto {
  const { existencias, esPedido = false, conRecetas = false } = puesto;
  if (!existencias) return LIBRE;
  if (existencias.controlaExistencias) {
    return estadoConControl({ producto, catalogo, existencias, esPedido, conRecetas });
  }
  const descarga = partesDe(producto, catalogo).some((parte) => parte.producto.descarga !== 'ninguna');
  return descarga ? { ...LIBRE, oculto: true } : LIBRE;
}
