import { z } from 'zod';

const fecha = z.iso.date();

/** El período del reporte; sin fechas, del primero de enero de este año a hoy. Máximo 366 días. */
export const esquemaConsultaDeReporte = z.object({
  desde: fecha.optional(),
  hasta: fecha.optional(),
  /** Solo lo atiende la rentabilidad. */
  cicloId: z.uuid().optional(),
});

export type ConsultaDeReporte = z.infer<typeof esquemaConsultaDeReporte>;
