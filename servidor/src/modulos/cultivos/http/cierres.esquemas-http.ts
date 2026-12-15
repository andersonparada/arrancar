import { z } from 'zod';
import { fechaOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Cerrar: la fecha (hoy por omisión) o la de la última cosecha. */
export const esquemaCierre = z.object({
  fecha: fechaOpcional(),
  enLaFechaDeLaUltimaCosecha: z.boolean().optional(),
});

export const esquemaReaperturaDeCiclo = z.object({ motivo: textoObligatorio(300) });

export type CierreSolicitado = z.infer<typeof esquemaCierre>;
export type ReaperturaSolicitada = z.infer<typeof esquemaReaperturaDeCiclo>;
