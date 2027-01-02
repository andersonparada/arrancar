import { z } from 'zod';
import {
  FORMAS_DE_ACLARAR,
  FORMAS_DE_PAGO,
  MEDIOS_DEL_TERCERO,
  ORIGENES_DEL_EFECTIVO,
  TRATOS_DE_LA_RETENCION,
} from '../dominio/pago-de-documento.js';

const opcional = <T extends z.ZodType>(esquema: T) =>
  esquema.nullish().transform((valor) => valor ?? null) as z.ZodType<z.output<T> | null, z.input<T> | null | undefined>;

const delMovimiento = {
  movimientoBancarioId: opcional(z.uuid()),
  medioDelTercero: opcional(z.enum(MEDIOS_DEL_TERCERO)),
  observacion: opcional(z.string().trim().max(300)),
  origenDelEfectivo: opcional(z.enum(ORIGENES_DEL_EFECTIVO)),
};

/** Lo que se contesta de un pago; el monto lo calcula el servidor. */
export const esquemaDatosDelPago = z.strictObject({
  forma: z.enum(FORMAS_DE_PAGO),
  fecha: opcional(z.iso.date()),
  sinRetener: z.array(z.enum(['iva', 'isr'])).default([]),
  tratoDeLaRetencion: opcional(z.enum(TRATOS_DE_LA_RETENCION)),
  ...delMovimiento,
});

/** «¿Ya se pagó?» */
export const esquemaRespuestaDePago = z.discriminatedUnion('situacion', [
  esquemaDatosDelPago.extend({ situacion: z.literal('pagada') }),
  z.strictObject({ situacion: z.literal('pendiente') }),
]);

/** «¿Qué pasó con ese dinero?» */
export const esquemaRespuestaDelDinero = z.discriminatedUnion('respuesta', [
  z.strictObject({ respuesta: z.literal('devuelto'), devolucion: esquemaDatosDelPago }),
  z.strictObject({ respuesta: z.literal('pendiente') }),
  z.strictObject({ respuesta: z.literal('nunca_se_pago') }),
]);

/** `buscar` acota los movimientos del banco por número, beneficiario o monto. */
export const esquemaOpcionesDePago = z.object({
  sentido: z.enum(['pago', 'devolucion']).default('pago'),
  buscar: z.string().trim().max(100).optional(),
  /** El día del pago, para saber si la empresa ya llevaba dinero guardado; hoy si falta. */
  fecha: z.iso.date().optional(),
  /** El proveedor de la compra, para avisar del cheque a nombre de otro. */
  proveedorId: z.uuid().optional(),
});

export const esquemaParamsDePago = z.object({ pagoId: z.uuid() });

const motivo = z.string().trim().min(1, 'Campo obligatorio.').max(300);

export const esquemaAclarar = z.strictObject({
  forma: z.enum(FORMAS_DE_ACLARAR),
  motivo: opcional(motivo),
  ...delMovimiento,
});

/** `salidaAManoAnulada` solo se pide al corregir un pago cuya salida se anotó a mano. */
export const esquemaCorregir = z.strictObject({
  datos: esquemaDatosDelPago,
  motivo,
  salidaAManoAnulada: z.boolean().optional(),
});

export const esquemaQuitar = z.strictObject({ motivo });

/** `mes` es cualquier día del mes en que se pagó (o se emitió la factura sin pagar). */
export const esquemaFiltroDeComprasPagadas = z.object({
  mes: z.iso.date().optional(),
  forma: z.enum([...FORMAS_DE_PAGO, 'contador']).optional(),
  usuarioId: z.uuid().optional(),
  situacion: z.enum(['pagada', 'sin_pagar', 'por_aclarar', 'le_deben']).optional(),
  sinBancarizar: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => (valor === 'true' ? true : undefined)),
});

export type FiltroDeComprasPagadas = z.output<typeof esquemaFiltroDeComprasPagadas>;
export type DatosDelPagoSolicitados = z.output<typeof esquemaDatosDelPago>;
export type OpcionesDePagoSolicitadas = z.output<typeof esquemaOpcionesDePago>;
export type AclararSolicitado = z.output<typeof esquemaAclarar>;
export type CorregirSolicitado = z.output<typeof esquemaCorregir>;
export type QuitarSolicitado = z.output<typeof esquemaQuitar>;
export type ParamsDePago = z.infer<typeof esquemaParamsDePago>;
