import { z } from 'zod';

const fecha = z.iso.date();

/** El período del reporte; sin fechas, del primero de enero de este año a hoy. Máximo 366 días. */
export const esquemaConsultaDeReporte = z.object({
  desde: fecha.optional(),
  hasta: fecha.optional(),
  /** Solo «Anticipos por pagar»: los que llevan más días que el plazo de la empresa. */
  soloAtrasados: z.stringbool().optional(),
});

export type ConsultaDeReporte = z.infer<typeof esquemaConsultaDeReporte>;
