import { z } from 'zod';
import { idObligatorio, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar una variedad; las reglas de negocio las revisa el dominio. */
export const esquemaVariedad = z.object({
  nombre: textoObligatorio(80),
  activo: z.boolean().default(true),
});

/** Una fila del Excel de variedades: el cultivo (por nombre en la hoja) y los datos de la variedad. */
export const esquemaVariedadConCultivo = esquemaVariedad.extend({ cultivoId: idObligatorio() });

export const esquemaParamsDeCultivo = z.object({ cultivoId: z.uuid() });
export const esquemaParamsVariedad = z.object({ cultivoId: z.uuid(), variedadId: z.uuid() });

export type VariedadSolicitada = z.infer<typeof esquemaVariedad>;
export type VariedadConCultivoSolicitada = z.infer<typeof esquemaVariedadConCultivo>;
export type ParamsDeCultivo = z.infer<typeof esquemaParamsDeCultivo>;
export type ParamsVariedad = z.infer<typeof esquemaParamsVariedad>;
