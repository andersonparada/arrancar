import { createHash } from 'node:crypto';
import type { Reclasificacion } from '../../../dominio/descarga-de-venta.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');

/** `null` y texto vacío son lo mismo: un reintento no cambia de contenido por eso. */
const limpio = (texto: string | null | undefined) => texto?.trim() || null;

/** El orden en que se escriben los lotes no cambia el contenido. */
function repartoCanonico({ lotes = [], lotesPorRegistrar = [] }: SolicitudDeVenta['lineas'][number]) {
  if (lotes.length === 0 && lotesPorRegistrar.length === 0) return [];
  const tomas = lotes.map((l) => `${l.productoId ?? ''}:${l.loteId}:${l.cantidad.trim()}`).sort();
  return [{ lotes: tomas, porRegistrar: [...lotesPorRegistrar].sort() }];
}

/** Con la misma clave, otros sabores son otra venta; el orden en que se tocaron no. */
function eleccionCanonica({ opciones = [] }: SolicitudDeVenta['lineas'][number]) {
  if (opciones.length === 0) return [];
  const elegido = opciones.map(({ productoId = '', renglonId, articulos, sin }) =>
    [productoId, renglonId, sin, ...articulos.map((a) => `${a.articuloId}:${a.veces}`).sort()].join('|'),
  );
  return [{ opciones: elegido.sort() }];
}

const lineasCanonicas = ({ lineas }: SolicitudDeVenta) =>
  lineas.map((linea) => [
    linea.productoId,
    linea.cantidad.trim(),
    linea.descuento ? [linea.descuento.tipo, linea.descuento.valor.trim()] : null,
    ...(linea.loteId ? [linea.loteId] : []),
    ...repartoCanonico(linea),
    ...eleccionCanonica(linea),
    ...(linea.menuId ? [{ menu: linea.menuId }] : []),
    ...(linea.precioAlVender ? [{ precio: linea.precioAlVender.trim() }] : []),
    ...(linea.monto ? [{ monto: linea.monto.trim() }] : []),
  ]);

const pagosCanonicos = ({ pagos }: SolicitudDeVenta) =>
  pagos.map((pago) => [
    pago.medioId,
    pago.monto.trim(),
    limpio(pago.recibido),
    limpio(pago.referencia),
    limpio(pago.bancoDelCheque),
  ]);

/** Solo entra lo que no es una venta de contado entregada, para no cambiar el hash de las demás. */
function condicionCanonica({ condicion = 'contado', entrega = 'entregada', anticipo }: SolicitudDeVenta) {
  if (condicion === 'contado' && entrega === 'entregada') return [];
  return [[condicion, entrega, anticipo ? Object.values(anticipo).map((valor) => limpio(valor)) : null]];
}

/**
 * El sha-256 de lo pedido en forma canónica (§4.7): con la misma clave y el mismo contenido, un reintento responde la
 * venta ya creada; con otro contenido, es un error. Las autorizaciones no entran: se gastan en el primer intento.
 */
export function hashDelContenido(solicitud: SolicitudDeVenta): string {
  return sha256(
    JSON.stringify([
      solicitud.cajaId,
      solicitud.formaId,
      solicitud.clienteId,
      lineasCanonicas(solicitud),
      pagosCanonicos(solicitud),
      solicitud.motivoDeControl,
      limpio(solicitud.motivoDeControlTexto),
      solicitud.fecha,
      limpio(solicitud.motivoDeRetrofecha),
      ...condicionCanonica(solicitud),
    ]),
  );
}

/** Las acciones de una venta que autoriza una segunda persona, ligadas a la venta y su monto. */
export type AccionDeVenta =
  | 'descuento'
  | 'retrofechar_a_anio_cerrado'
  | 'anular_venta'
  | 'devolver_otro_medio'
  | 'anular_recibo'
  | 'aceptar_devolucion'
  | 'exceder_limite'
  | 'cobro_directo_sobre_tope'
  | 'devolver_venta'
  | 'anular_devolucion_de_venta'
  | 'cerrar_sin_factura'
  | 'rebajar_venta';

/** A qué se liga la autorización: la acción, la caja y la venta (la clave al registrar, el id al anular) y el monto. */
export interface OperacionDeVenta {
  accion: AccionDeVenta;
  cajaId: string;
  /** `claveDeIdempotencia` al registrar; `ventaId` al anular o entregar; `cobroId` al anular un recibo. */
  referencia: string;
  /**
   * En centavos: el descuento (`descuento`), el total de la venta (`anular_venta`), lo que se va a fiar
   * (`exceder_limite`) o lo que se recibe, sin el vuelto (`cobro_directo_sobre_tope`); nulo en la retrofecha.
   */
  montoEnCentavos: number | null;
  /** Solo al anular con merma o salida especial: quien autoriza también aprueba el faltante, así que no puede cambiar. */
  reclasificacion?: Reclasificacion | null;
  /** Solo al anular una venta con factura: quien autoriza aprueba también por qué se anula. */
  causa?: string | null;
}

/** Las causas por ingrediente en un orden fijo: las tres huellas que las firman las escriben igual. */
export const causasPorArticuloEnOrden = (causas: Reclasificacion['causasPorArticulo'] = []): string[] =>
  causas.map((propia) => `${propia.articuloId}:${propia.causa}`).sort();

/** El destino, la causa y, si hay ingredientes con otra, cada una en un orden fijo. */
const delDestinoDe = ({ causa, causaConcreta, causasPorArticulo }: Reclasificacion): string[] => [
  causa,
  causaConcreta,
  ...causasPorArticuloEnOrden(causasPorArticulo),
];

/**
 * El hash que liga la autorización a la venta (`autorizaciones_de_caja.hash_de_operacion`): sha-256 de
 * `accion|cajaId|referencia|montoEnCentavos`, con merma o salida especial `|destino|causa` y, al anular una venta con
 * factura, `|causaDeAnulacion`. Quien pide la
 * autorización lo calcula con la misma fórmula, y el servidor lo vuelve a calcular al gastarla: una autorización de una
 * venta no sirve para otra.
 */
export function hashDeAutorizacionDeVenta(operacion: OperacionDeVenta): string {
  const { accion, cajaId, referencia, montoEnCentavos, reclasificacion, causa } = operacion;
  const delDestino = reclasificacion ? delDestinoDe(reclasificacion) : [];
  const deLaFactura = causa ? [causa] : [];
  return sha256([accion, cajaId, referencia, montoEnCentavos ?? '', ...delDestino, ...deLaFactura].join('|'));
}

export interface LotesVencidosAutorizables {
  cajaId: string;
  referencia: string;
  clienteId: string | null;
  motivo: string;
  lotes: readonly { loteId: string; cantidad: string }[];
}

/**
 * La huella de una autorización para sacar lotes vencidos: cambia un lote, una cantidad, el cliente o el motivo y ya no
 * sirve. La calcula siempre el servidor; el monto se compara aparte.
 */
export function hashDeLotesVencidos({ cajaId, referencia, clienteId, motivo, lotes }: LotesVencidosAutorizables) {
  const ordenados = [...lotes].sort((a, b) => a.loteId.localeCompare(b.loteId));
  return sha256(
    JSON.stringify({
      version: 1,
      accion: 'vender_lote_vencido',
      cajaId,
      referencia,
      clienteId,
      motivo,
      lotes: ordenados.map(({ loteId, cantidad }) => ({ loteId, cantidad })),
    }),
  );
}
