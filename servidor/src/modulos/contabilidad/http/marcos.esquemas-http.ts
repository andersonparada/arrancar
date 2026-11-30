import { z } from 'zod';
import { opcionObligatoria, opcionOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { EDICIONES_NIIF, MARCOS } from '../dominio/marcos/marco.js';

export const esquemaParamsDeMarco = z.object({ ejercicio: z.coerce.number().int().min(2000).max(2200) });

/** La edición solo va con NIIF Pymes; el dominio revisa que concuerde con el marco. */
export const esquemaMarco = z.object({
  marco: opcionObligatoria(MARCOS),
  edicion: opcionOpcional(EDICIONES_NIIF),
});

export type ParamsDeMarco = z.output<typeof esquemaParamsDeMarco>;
export type MarcoSolicitado = z.output<typeof esquemaMarco>;
