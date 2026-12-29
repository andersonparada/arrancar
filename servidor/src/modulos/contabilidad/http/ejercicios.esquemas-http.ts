import { z } from 'zod';
import { textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaParamsDeEjercicio = z.object({ ejercicio: z.coerce.number().int().min(2000).max(2999) });

/** La huella de la revisión que vio quien cierra y el motivo, que solo se exige si la revisión lo pide. */
export const esquemaCierreDeEjercicio = z.object({
  huella: z.string().length(64, 'La huella de la revisión no es válida.'),
  motivo: textoOpcional(500),
});

export type ParamsDeEjercicio = z.output<typeof esquemaParamsDeEjercicio>;
export type CierreDeEjercicioSolicitado = z.output<typeof esquemaCierreDeEjercicio>;
