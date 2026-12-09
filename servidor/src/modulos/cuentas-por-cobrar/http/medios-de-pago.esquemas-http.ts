import { z } from 'zod';
import { textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un medio de pago; las reglas de negocio las revisa el dominio. */
export const esquemaMedioDePago = z.object({
  nombre: textoObligatorio(60),
  esEfectivo: z.boolean().default(false),
  pideReferencia: z.boolean().default(false),
  activo: z.boolean().default(true),
});

export const esquemaParamsMedioDePago = z.object({ medioDePagoId: z.uuid() });

export type MedioDePagoSolicitado = z.infer<typeof esquemaMedioDePago>;
export type ParamsMedioDePago = z.infer<typeof esquemaParamsMedioDePago>;
