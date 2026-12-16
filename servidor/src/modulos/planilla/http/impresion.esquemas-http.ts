import { z } from 'zod';

/** Los recibos de toda la planilla, o solo los de una persona. */
export const esquemaConsultaDeRecibosEnPdf = z.object({ trabajadorId: z.uuid().optional() });

/** La relación terminada cuyo certificado se pide. */
export const esquemaParamsRelacion = z.object({ relacionId: z.uuid() });

/** Lo que el trabajador pide que conste además de lo obligatorio (CT art. 87); nada se guarda. */
export const esquemaConsultaDeCertificado = z.object({
  eficiencia: z.string().trim().max(300).optional(),
  conducta: z.string().trim().max(300).optional(),
  causa: z.stringbool().optional(),
});

export type ParamsRelacion = z.infer<typeof esquemaParamsRelacion>;
export type ConsultaDeCertificado = z.infer<typeof esquemaConsultaDeCertificado>;
export type ConsultaDeRecibosEnPdf = z.infer<typeof esquemaConsultaDeRecibosEnPdf>;
