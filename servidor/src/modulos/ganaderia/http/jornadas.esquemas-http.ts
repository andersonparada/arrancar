import { z } from 'zod';
import {
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ACTIVIDADES_DE_JORNADA } from '../dominio/jornada.js';

/** Lo que llega al abrir una jornada; las reglas de negocio las revisa el dominio. */
export const esquemaJornada = z
  .object({
    fecha: fechaObligatoria(),
    localidadId: idObligatorio(),
    loteId: idOpcional(),
    actividad: opcionObligatoria(ACTIVIDADES_DE_JORNADA),
    responsable: textoObligatorio(120),
    observaciones: textoOpcional(500),
  })
  .strict();

export const esquemaParamsJornada = z.object({ jornadaId: z.uuid() });

export const esquemaFiltroDeJornadas = z.object({
  localidadId: z.uuid().optional(),
  actividad: z.enum(ACTIVIDADES_DE_JORNADA).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type JornadaSolicitada = z.infer<typeof esquemaJornada>;
export type ParamsJornada = z.infer<typeof esquemaParamsJornada>;
export type FiltroDeJornadasSolicitado = z.infer<typeof esquemaFiltroDeJornadas>;
