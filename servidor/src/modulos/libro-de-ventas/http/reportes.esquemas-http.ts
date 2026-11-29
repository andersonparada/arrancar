import { z } from 'zod';

/** Cada reporte toma solo los parámetros que usa y los valida (el caso de uso); aquí solo se revisa el formato. */
export const esquemaConsultaDeReporte = z.object({
  desde: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Escriba "desde" como AAAA-MM.')
    .optional(),
  hasta: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Escriba "hasta" como AAAA-MM.')
    .optional(),
  corte: z.iso.date('Escriba "corte" como AAAA-MM-DD.').optional(),
  anio: z
    .string()
    .regex(/^\d{4}$/, 'Escriba "anio" como AAAA.')
    .optional(),
});
export type ConsultaDeReporteSolicitada = z.infer<typeof esquemaConsultaDeReporte>;
