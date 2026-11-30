import { z } from 'zod';
import { textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Un período: el ejercicio (año) y el mes, de 1 a 12 o 13 para el período de cierre. */
export const esquemaParamsDePeriodo = z.object({
  ejercicio: z.coerce.number().int().min(2000).max(2999),
  mes: z.coerce.number().int().min(1).max(13),
});

/** La huella de la revisión que vio quien cierra y el motivo, que solo se exige si la revisión lo pide. */
export const esquemaCierreDePeriodo = z.object({
  huella: z.string().length(64, 'La huella de la revisión no es válida.'),
  motivo: textoOpcional(500),
});

export const esquemaReaperturaDePeriodo = z.object({ motivo: textoObligatorio(500) });

export type ParamsDePeriodo = z.output<typeof esquemaParamsDePeriodo>;
export type CierreDePeriodoSolicitado = z.output<typeof esquemaCierreDePeriodo>;
export type ReaperturaDePeriodoSolicitada = z.output<typeof esquemaReaperturaDePeriodo>;
