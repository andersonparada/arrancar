import { z } from 'zod';
import { textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un destino; las reglas de negocio las revisa el dominio. */
export const esquemaDestino = z.object({
  nombre: textoObligatorio(40),
  activo: z.boolean().default(true),
});

export const esquemaParamsDestino = z.object({ destinoId: z.uuid() });

export type DestinoSolicitado = z.infer<typeof esquemaDestino>;
export type ParamsDestino = z.infer<typeof esquemaParamsDestino>;
