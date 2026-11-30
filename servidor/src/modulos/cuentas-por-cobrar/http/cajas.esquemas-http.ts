import { z } from 'zod';
import { idOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar una caja; las reglas de negocio las revisa el dominio. */
export const esquemaCaja = z.object({
  nombre: textoObligatorio(80),
  localidadId: idOpcional(),
  bodegaId: idOpcional(),
  activa: z.boolean().default(true),
});

export const esquemaParamsCaja = z.object({ cajaId: z.uuid() });

export type CajaSolicitada = z.infer<typeof esquemaCaja>;
export type ParamsCaja = z.infer<typeof esquemaParamsCaja>;
