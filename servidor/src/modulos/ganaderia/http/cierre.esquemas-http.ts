import { z } from 'zod';
import { fechaObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaCierre = z.object({ fecha: fechaObligatoria() }).strict();

/** El largo del motivo (10 a 300) lo revisa el dominio, con su propio código de error. */
export const esquemaReapertura = z.object({ fecha: fechaObligatoria(), motivo: textoObligatorio(2000) }).strict();

export type CierreSolicitado = z.infer<typeof esquemaCierre>;
export type ReaperturaSolicitada = z.infer<typeof esquemaReapertura>;
