import { z } from 'zod';
import {
  enteroOpcional,
  fechaOpcional,
  idObligatorio,
  opcionObligatoria,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar una fiesta local; las reglas de negocio las revisa el dominio. */
export const esquemaFiestaLocal = z.object({
  localidadId: idObligatorio(),
  nombre: textoObligatorio(80),
  repeticion: opcionObligatoria(['anual', 'unica']),
  mes: enteroOpcional(),
  dia: enteroOpcional(),
  fecha: fechaOpcional(),
  medioDia: z.boolean().default(false),
  activo: z.boolean().default(true),
});

export const esquemaParamsFiestaLocal = z.object({ fiestaLocalId: z.uuid() });

export type FiestaLocalSolicitado = z.infer<typeof esquemaFiestaLocal>;
export type ParamsFiestaLocal = z.infer<typeof esquemaParamsFiestaLocal>;
