import { z } from 'zod';
import { enteroObligatorio, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un rubro; las reglas de negocio las revisa el dominio. */
export const esquemaRubro = z.object({
  nombre: textoObligatorio(60),
  orden: enteroObligatorio(),
  activo: z.boolean().default(true),
});

export const esquemaParamsRubro = z.object({ rubroId: z.uuid() });

export type RubroSolicitado = z.infer<typeof esquemaRubro>;
export type ParamsRubro = z.infer<typeof esquemaParamsRubro>;
