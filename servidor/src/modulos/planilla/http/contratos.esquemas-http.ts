import { z } from 'zod';
import { fechaOpcional } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaParamsDeRelacion = z.object({ trabajadorId: z.uuid(), relacionId: z.uuid() });
export const esquemaParamsDeCondicion = z.object({ condicionId: z.uuid() });

/** La antigüedad corregida, siempre con su motivo (§23.7.5). */
export const esquemaCorreccionDeAntiguedad = z.object({
  antiguedadDesde: z.iso.date(),
  motivo: z.string().trim().min(1, 'Campo obligatorio.').max(300),
});

/** La fecha de ingreso corregida; atrasarla pide confirmar que quita tiempo de servicio. */
export const esquemaCorreccionDeInicio = z.object({
  fechaDeInicio: z.iso.date(),
  motivo: z.string().trim().min(1, 'Campo obligatorio.').max(300),
  confirmaQueQuitaTiempo: z.boolean().default(false),
});

/** Los papeles del contrato: lo ausente se deja sin fecha. */
export const esquemaPapelesDelContrato = z.object({
  fechaDeEnvioADgt: fechaOpcional(),
  constanciaVerbalEntregadaEn: fechaOpcional(),
});

export const esquemaEnvioDeCondicionADgt = z.object({ fechaDeEnvioADgt: fechaOpcional() });

export type ParamsDeRelacion = z.infer<typeof esquemaParamsDeRelacion>;
export type ParamsDeCondicion = z.infer<typeof esquemaParamsDeCondicion>;
export type CorreccionDeAntiguedad = z.infer<typeof esquemaCorreccionDeAntiguedad>;
export type CorreccionDeInicioSolicitada = z.infer<typeof esquemaCorreccionDeInicio>;
export type PapelesSolicitados = z.infer<typeof esquemaPapelesDelContrato>;
export type EnvioDeCondicionADgt = z.infer<typeof esquemaEnvioDeCondicionADgt>;
