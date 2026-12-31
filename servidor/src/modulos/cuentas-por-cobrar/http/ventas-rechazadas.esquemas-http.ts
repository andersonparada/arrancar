import { z } from 'zod';

export const esquemaSustitutaExterna = z.object({
  serie: z.string().trim().min(1, 'Escriba la serie.').max(20),
  numero: z.string().trim().min(1, 'Escriba el número.').max(20),
  autorizacion: z.guid('La autorización es el código de 36 caracteres de la factura.'),
  fechaDeEmision: z.iso.date(),
  motivoDelMesDeclarado: z.string().trim().max(300).nullish(),
});

/** La constancia (PDF o foto) en base64 y la autorización de quien aprueba el cierre. */
export const esquemaCierreSinFactura = z.object({
  motivo: z.string().trim().min(1, 'Escriba el motivo.').max(300),
  constancia: z.base64().max(7_000_000, 'La constancia pesa más de 5 MB.'),
  nombre: z.string().trim().max(120).nullish(),
  autorizacionId: z.uuid().nullish(),
});

export type SustitutaExternaSolicitada = z.infer<typeof esquemaSustitutaExterna>;
export type CierreSinFacturaSolicitado = z.infer<typeof esquemaCierreSinFactura>;
