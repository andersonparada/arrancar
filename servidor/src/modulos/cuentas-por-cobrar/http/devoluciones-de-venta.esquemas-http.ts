import { CAUSAS_DE_MERMA } from '../dominio/descarga-de-venta.js';
import { DESTINOS_DE_LO_HECHO } from '../dominio/insumos-de-devolucion.js';
import { z } from 'zod';
import { CAUSAS_DE_ANULACION_DE_FACTURA } from '../dominio/anulacion-de-venta-con-factura.js';
import { decimalObligatorio, decimalOpcional, fechaOpcional } from '../../core/compartido/http/esquemas-comunes.js';

const cantidad = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/, 'Una cantidad con hasta 4 decimales.');
const texto = (maximo: number) => z.string().trim().max(maximo).nullish();

const linea = z.object({
  /** Obligatorio en lo que se hace al momento de venderlo. */
  destinoDeReceta: z.enum(DESTINOS_DE_LO_HECHO).nullish(),
  lineaId: z.uuid(),
  cantidad,
  lotes: z
    .array(z.object({ movimientoDeSalidaId: z.uuid(), cantidad }))
    .max(50)
    .optional(),
});

const nota = z.object({
  tipoDte: z.enum(['NCRE', 'NABN']),
  serie: z.string().trim().min(1).max(20),
  numero: z.string().trim().min(1).max(20),
  autorizacion: z.guid('La autorización es el código de 36 caracteres de la nota.'),
  fechaDeEmision: z.iso.date(),
  total: decimalObligatorio(2),
  iva: decimalOpcional(2),
});

export const cuerpoDeLaDevolucionDeVenta = z.object({
  claveDeIdempotencia: z.uuid(),
  lineas: z.array(linea).min(1).max(200),
  motivo: z.string().trim().min(1).max(300),
  destino: z.enum(['entregar', 'a_favor']).nullish(),
  medioId: z.uuid().nullish(),
  referencia: texto(60),
  recibidoPor: texto(120),
  chequeConfirmado: z.boolean().optional(),
  chequeraId: z.uuid().optional(),
  cuentaBancariaId: z.uuid().optional(),
  noNegociable: z.boolean().optional(),
  nota: nota.nullish(),
  autorizacionId: z.uuid().nullish(),
  /** Solo si algo «se preparó y se perdió». */
  perdida: z
    .object({
      causa: z.enum(CAUSAS_DE_MERMA).optional(),
      causasPorArticulo: z
        .array(z.object({ articuloId: z.uuid(), causa: z.enum(CAUSAS_DE_MERMA) }))
        .max(100)
        .optional(),
      soporteNumero: texto(60),
      soporteArchivoId: z.uuid().nullish(),
    })
    .nullish(),
  autorizacionDeAceptacionId: z.uuid().nullish(),
});

/** Con certificador no se escribe la nota: la pide el sistema. */
export const cuerpoDeLaDevolucionCertificada = cuerpoDeLaDevolucionDeVenta.omit({ nota: true }).extend({
  clienteDelSaldoId: z.uuid().nullish(),
});

export const esquemaParamsDevolucionDeVenta = z.object({ id: z.uuid() });

export type DevolucionDeVentaSolicitada = z.infer<typeof cuerpoDeLaDevolucionDeVenta>;

export const cuerpoDeLaAnulacionDeDevolucion = z.object({
  motivo: z.string().trim().min(1).max(300),
  autorizacionId: z.uuid().optional(),
  causa: z.enum(CAUSAS_DE_ANULACION_DE_FACTURA).nullish(),
  fechaDeAnulacionSat: fechaOpcional(),
});

export type AnulacionDeDevolucionSolicitada = z.infer<typeof cuerpoDeLaAnulacionDeDevolucion>;
