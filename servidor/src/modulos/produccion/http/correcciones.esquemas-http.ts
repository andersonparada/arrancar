import { z } from 'zod';

const texto = z.string().trim().min(1, 'Escríbalo.').max(300);
const cantidad = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/, 'Escriba un número con 4 decimales como máximo.');

export const esquemaSolicitudDeCorreccion = z.object({
  claveDeCaptura: z.uuid(),
  motivo: texto,
  comprobacion: texto,
  productos: z
    .array(z.object({ articuloId: z.uuid(), cantidadCorrecta: cantidad }))
    .min(1)
    .max(50),
});
export const esquemaAprobacionDeCorreccion = z.object({
  huella: z.string().length(64),
  motivo: texto.nullable().default(null),
  confirmaciones: z
    .object({
      errorDePeso: z.boolean().optional(),
      noEsLaMismaDiferencia: z.boolean().optional(),
      vioElConteoAnulado: z.boolean().optional(),
    })
    .default({}),
});
export const esquemaMotivoDeCorreccion = z.object({ motivo: texto });
export const esquemaFiltrosDeCorrecciones = z.object({
  estado: z.enum(['pedida', 'aprobada', 'rechazada', 'anulada']).optional(),
  ordenId: z.uuid().optional(),
});
export const esquemaParamsCorreccion = z.object({ correccionId: z.uuid() });
export const esquemaParamsLoteACorregir = z.object({ ordenId: z.uuid() });

export type SolicitudDeCorreccionHttp = z.infer<typeof esquemaSolicitudDeCorreccion>;
export type AprobacionDeCorreccionHttp = z.infer<typeof esquemaAprobacionDeCorreccion>;
export type MotivoDeCorreccion = z.infer<typeof esquemaMotivoDeCorreccion>;
export type FiltrosDeCorrecciones = z.infer<typeof esquemaFiltrosDeCorrecciones>;
export type ParamsCorreccion = z.infer<typeof esquemaParamsCorreccion>;
export type ParamsLoteACorregir = z.infer<typeof esquemaParamsLoteACorregir>;
