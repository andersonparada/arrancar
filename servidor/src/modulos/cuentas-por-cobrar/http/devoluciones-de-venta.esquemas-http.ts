import { z } from 'zod';

const cantidad = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/, 'Una cantidad con hasta 4 decimales.');
const texto = (maximo: number) => z.string().trim().max(maximo).nullish();

const linea = z.object({
  lineaId: z.uuid(),
  cantidad,
  lotes: z
    .array(z.object({ movimientoDeSalidaId: z.uuid(), cantidad }))
    .max(50)
    .optional(),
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
  autorizacionId: z.uuid().nullish(),
  autorizacionDeAceptacionId: z.uuid().nullish(),
});

export const esquemaParamsDevolucionDeVenta = z.object({ id: z.uuid() });

export type DevolucionDeVentaSolicitada = z.infer<typeof cuerpoDeLaDevolucionDeVenta>;
