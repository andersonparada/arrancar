import { z } from 'zod';
import { opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { ESPECIES } from '../dominio/especies.js';

/** Forma de lo que llega al registrar o cambiar una raza; las reglas de negocio las revisa el dominio. */
export const esquemaRaza = z
  .object({
    nombre: textoObligatorio(60),
    especie: opcionObligatoria(ESPECIES),
    activo: z.boolean().default(true),
  })
  .strict();

export const esquemaParamsRaza = z.object({ razaId: z.uuid() });

export type RazaSolicitado = z.infer<typeof esquemaRaza>;
export type ParamsRaza = z.infer<typeof esquemaParamsRaza>;
