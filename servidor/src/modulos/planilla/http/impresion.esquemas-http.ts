import { z } from 'zod';

/** Los recibos de toda la planilla, o solo los de una persona. */
export const esquemaConsultaDeRecibosEnPdf = z.object({ trabajadorId: z.uuid().optional() });

export type ConsultaDeRecibosEnPdf = z.infer<typeof esquemaConsultaDeRecibosEnPdf>;
