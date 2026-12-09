import { z } from 'zod';
import { fechaOpcional, textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un fierro; las reglas de negocio las revisa el dominio. */
export const esquemaFierro = z
  .object({
    nombre: textoObligatorio(60),
    numeroDeRegistro: textoOpcional(40),
    fechaDeRegistro: fechaOpcional(),
    registradoEn: textoOpcional(120),
    titular: textoOpcional(150),
    activo: z.boolean().default(true),
  })
  .strict();

export const esquemaParamsFierro = z.object({ fierroId: z.uuid() });

export type FierroSolicitado = z.infer<typeof esquemaFierro>;
export type ParamsFierro = z.infer<typeof esquemaParamsFierro>;
