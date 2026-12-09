import { z } from 'zod';
import { idObligatorio, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un tipo de labor; las reglas de negocio las revisa el dominio. */
export const esquemaTipoDeLabor = z.object({
  nombre: textoObligatorio(60),
  rubroId: idObligatorio(),
  aplicaInsumos: z.boolean().default(false),
  esCosecha: z.boolean().default(false),
  esTransformacion: z.boolean().default(false),
  activo: z.boolean().default(true),
});

export const esquemaParamsTipoDeLabor = z.object({ tipoDeLaborId: z.uuid() });

export type TipoDeLaborSolicitado = z.infer<typeof esquemaTipoDeLabor>;
export type ParamsTipoDeLabor = z.infer<typeof esquemaParamsTipoDeLabor>;
