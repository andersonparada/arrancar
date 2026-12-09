import { z } from 'zod';
import { fechaObligatoria, fechaOpcional, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_DE_PLANILLA } from '../dominio/datos-de-planilla.js';

/** Forma de lo que llega al crear una planilla ordinaria; el dominio revisa el período, el grupo y las fechas. */
export const esquemaPlanilla = z.object({
  grupoDePagoId: idObligatorio(),
  desde: fechaObligatoria(),
  hasta: fechaObligatoria(),
  fechaDePago: fechaOpcional(),
  mesDeSeguridadSocial: fechaOpcional(),
});

export const esquemaParamsPlanilla = z.object({ planillaId: z.uuid() });

export const esquemaConsultaDePlanillas = z.object({
  grupoDePagoId: z.uuid().optional(),
  estado: z.enum(ESTADOS_DE_PLANILLA).optional(),
  anio: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const esquemaConsultaDeSugerencia = z.object({ grupoDePagoId: z.uuid() });

export type PlanillaSolicitada = z.infer<typeof esquemaPlanilla>;
export type ParamsPlanilla = z.infer<typeof esquemaParamsPlanilla>;
export type ConsultaDePlanillas = z.infer<typeof esquemaConsultaDePlanillas>;
export type ConsultaDeSugerencia = z.infer<typeof esquemaConsultaDeSugerencia>;
