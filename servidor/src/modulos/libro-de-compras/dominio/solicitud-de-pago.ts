import type { FormaDePago, MedioDelTercero, OrigenDelEfectivo, TratoDeLaRetencion } from './pago-de-documento.js';
import type { ImpuestoRetenido } from './retencion-propuesta.js';

/** Lo que el usuario contesta de un pago; el monto lo calcula el servidor. */
export interface DatosDelPago {
  forma: FormaDePago;
  /** Sin ella vale la fecha de la factura (al registrar) o hoy. */
  fecha: string | null;
  movimientoBancarioId: string | null;
  /** Las retenciones que no se practicaron: ese dinero también se le entregó al proveedor. */
  sinRetener: ImpuestoRetenido[];
  tratoDeLaRetencion: TratoDeLaRetencion | null;
  medioDelTercero: MedioDelTercero | null;
  observacion: string | null;
  /** Solo en efectivo, con dinero guardado y cajas de turno a la vez. */
  origenDelEfectivo?: OrigenDelEfectivo | null;
}

/** «¿Ya se pagó?»: sí (con sus datos) o todavía no. */
export type RespuestaDePago = ({ situacion: 'pagada' } & DatosDelPago) | { situacion: 'pendiente' };

/** Lo que pasó con el dinero de una factura pagada al anularla o al recibir su nota de crédito. */
export const DESTINOS_DEL_DINERO = ['devuelto', 'pendiente', 'nunca_se_pago'] as const;

export type RespuestaDelDinero =
  { respuesta: 'pendiente' | 'nunca_se_pago' } | { respuesta: 'devuelto'; devolucion: DatosDelPago };
