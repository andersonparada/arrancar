import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { AccionAAutorizar } from '../servicios/autorizaciones.api';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';

/** sha-256 en hexadecimal de un texto. */
export async function sha256(texto: string): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(resumen)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export interface OperacionAutorizada {
  accion: AccionAAutorizar | AccionAutorizable;
  cajaId: string;
  /** La clave de idempotencia al registrar una venta; el id de la venta al anularla; el de la línea al descargarla. */
  referencia: string;
  /** El monto de la operación, en quetzales como texto (`"125.50"`); nulo si la acción no lleva monto. */
  monto: string | null;
  /** Solo al anular con merma o salida especial: quien autoriza también aprueba el faltante, así que no puede cambiar. */
  reclasificacion?: {
    causa: string;
    causaConcreta: string;
    causasPorArticulo?: { articuloId: string; causa: string }[];
  } | null;
  /** Solo al anular una venta con factura: quien autoriza aprueba también por qué se anula. */
  causa?: string | null;
}

/**
 * El hash que liga la autorización a la venta: `accion|cajaId|referencia|centavos`, y con merma o salida especial,
 * además `|causa|causaConcreta`, y al anular una venta con factura, `|causaDeAnulacion`. Es la misma fórmula del servidor,
 * que la vuelve a calcular al gastar la autorización; así la de una venta no sirve para otra.
 */
export function hashDeLaOperacion(operacion: OperacionAutorizada): Promise<string> {
  const { accion, cajaId, referencia, monto, reclasificacion, causa } = operacion;
  const porArticulo = (reclasificacion?.causasPorArticulo ?? []).map((c) => `${c.articuloId}:${c.causa}`).sort();
  const delDestino = reclasificacion ? [reclasificacion.causa, reclasificacion.causaConcreta, ...porArticulo] : [];
  const centavos = monto === null ? '' : (aCentavos(monto) ?? '');
  const deLaFactura = causa ? [causa] : [];
  return sha256([accion, cajaId, referencia, centavos, ...delDestino, ...deLaFactura].join('|'));
}
