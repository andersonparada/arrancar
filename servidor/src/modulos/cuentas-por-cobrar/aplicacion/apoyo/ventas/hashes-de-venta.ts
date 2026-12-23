import { createHash } from 'node:crypto';
import type { Reclasificacion } from '../../../dominio/descarga-de-venta.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');

/** `null` y texto vacío son lo mismo: un reintento no cambia de contenido por eso. */
const limpio = (texto: string | null | undefined) => texto?.trim() || null;

const lineasCanonicas = ({ lineas }: SolicitudDeVenta) =>
  lineas.map((linea) => [
    linea.productoId,
    linea.cantidad.trim(),
    linea.descuento ? [linea.descuento.tipo, linea.descuento.valor.trim()] : null,
    ...(linea.loteId ? [linea.loteId] : []),
  ]);

const pagosCanonicos = ({ pagos }: SolicitudDeVenta) =>
  pagos.map((pago) => [
    pago.medioId,
    pago.monto.trim(),
    limpio(pago.recibido),
    limpio(pago.referencia),
    limpio(pago.bancoDelCheque),
  ]);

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
    ]),
  );
}

/** Las acciones de una venta que autoriza una segunda persona. */
export type AccionDeVenta = 'descuento' | 'retrofechar_a_anio_cerrado' | 'anular_venta' | 'cobro_directo_sobre_tope';

/** A qué se liga la autorización: la acción, la caja y la venta (la clave al registrar, el id al anular) y el monto. */
export interface OperacionDeVenta {
  accion: AccionDeVenta;
  cajaId: string;
  /** `claveDeIdempotencia` al registrar; `ventaId` al anular. */
  referencia: string;
  /** El descuento en centavos (`descuento`) o el total de la venta en centavos (`anular_venta`, `cobro_directo_sobre_tope`); nulo en la retrofecha. */
  montoEnCentavos: number | null;
  /** Solo al anular con merma o salida especial: quien autoriza también aprueba el faltante, así que no puede cambiar. */
  reclasificacion?: Reclasificacion | null;
}

/**
 * El hash que liga la autorización a la venta (`autorizaciones_de_caja.hash_de_operacion`): sha-256 de
 * `accion|cajaId|referencia|montoEnCentavos`, y con merma o salida especial, además `|destino|causa`. Quien pide la
 * autorización lo calcula con la misma fórmula, y el servidor lo vuelve a calcular al gastarla: una autorización de una
 * venta no sirve para otra.
 */
export function hashDeAutorizacionDeVenta(operacion: OperacionDeVenta): string {
  const { accion, cajaId, referencia, montoEnCentavos, reclasificacion } = operacion;
  const delDestino = reclasificacion ? [reclasificacion.causa, reclasificacion.causaConcreta] : [];
  return sha256([accion, cajaId, referencia, montoEnCentavos ?? '', ...delDestino].join('|'));
}
