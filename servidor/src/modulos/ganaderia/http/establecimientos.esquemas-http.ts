import { z } from 'zod';
import {
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { TENENCIAS_DE_ESTABLECIMIENTO } from '../dominio/establecimiento.js';
import { ESPECIES } from '../dominio/especies.js';

/** Forma de lo que llega al registrar o cambiar un establecimiento; las reglas de negocio las revisa el dominio. */
export const esquemaEstablecimiento = z
  .object({
    localidadId: idObligatorio(),
    cue: textoOpcional(13),
    inscritoEnMaga: z.boolean().default(false),
    fechaDeInscripcion: fechaOpcional(),
    georreferenciadoAnteSat: z.boolean().default(false),
    tenencia: opcionObligatoria(TENENCIAS_DE_ESTABLECIMIENTO),
    titularId: idOpcional(),
    titular: textoOpcional(150),
    especies: z.array(z.enum(ESPECIES)).max(ESPECIES.length),
    observaciones: textoOpcional(500),
  })
  .strict();

export const esquemaParamsEstablecimiento = z.object({ establecimientoId: z.uuid() });

export type EstablecimientoSolicitado = z.infer<typeof esquemaEstablecimiento>;
export type ParamsEstablecimiento = z.infer<typeof esquemaParamsEstablecimiento>;
