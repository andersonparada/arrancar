import { z } from 'zod';
import { dpiOpcional, textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un jornalero; las reglas de negocio las revisa el dominio. */
export const esquemaJornalero = z.object({
  nombre: textoObligatorio(120),
  dpi: dpiOpcional,
  terceroId: z
    .uuid()
    .nullish()
    .transform((valor) => valor ?? null),
  afiliadoIgss: z.boolean().default(false),
  numeroDeAfiliacion: textoOpcional(20),
  activo: z.boolean().default(true),
});

export const esquemaParamsJornalero = z.object({ jornaleroId: z.uuid() });

export type JornaleroSolicitado = z.infer<typeof esquemaJornalero>;
export type ParamsJornalero = z.infer<typeof esquemaParamsJornalero>;
