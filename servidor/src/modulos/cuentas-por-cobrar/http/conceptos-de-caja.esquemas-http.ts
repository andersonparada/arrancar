import { z } from 'zod';
import { opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un concepto de caja; las reglas de negocio las revisa el dominio. */
export const esquemaConceptoDeCaja = z.object({
  nombre: textoObligatorio(80),
  tipo: opcionObligatoria(['ingreso', 'gasto']),
  activo: z.boolean().default(true),
});

export const esquemaParamsConceptoDeCaja = z.object({ conceptoDeCajaId: z.uuid() });

export type ConceptoDeCajaSolicitado = z.infer<typeof esquemaConceptoDeCaja>;
export type ParamsConceptoDeCaja = z.infer<typeof esquemaParamsConceptoDeCaja>;
