import { z } from 'zod';
import { textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar una variedad; las reglas de negocio las revisa el dominio. */
export const esquemaVariedad = z.object({
  nombre: textoObligatorio(80),
  activo: z.boolean().default(true),
});

export const esquemaParamsDeCultivo = z.object({ cultivoId: z.uuid() });
export const esquemaParamsVariedad = z.object({ cultivoId: z.uuid(), variedadId: z.uuid() });

export type VariedadSolicitada = z.infer<typeof esquemaVariedad>;
export type ParamsDeCultivo = z.infer<typeof esquemaParamsDeCultivo>;
export type ParamsVariedad = z.infer<typeof esquemaParamsVariedad>;
