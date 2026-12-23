import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { AccionAAutorizar } from '../servicios/autorizaciones.api';

/** sha-256 en hexadecimal de un texto. */
export async function sha256(texto: string): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(resumen)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export interface OperacionAutorizada {
  accion: AccionAAutorizar;
  cajaId: string;
  /** La clave de idempotencia al registrar una venta; el id de la venta al anularla; el de la línea al descargarla. */
  referencia: string;
  /** El monto de la operación, en quetzales como texto (`"125.50"`); nulo si la acción no lleva monto. */
  monto: string | null;
}

/**
 * El hash que liga la autorización a la venta: `accion|cajaId|referencia|centavos`. Es la misma fórmula del servidor,
 * que la vuelve a calcular al gastar la autorización; así la de una venta no sirve para otra.
 */
export function hashDeLaOperacion({ accion, cajaId, referencia, monto }: OperacionAutorizada): Promise<string> {
  return sha256([accion, cajaId, referencia, monto === null ? '' : (aCentavos(monto) ?? '')].join('|'));
}
