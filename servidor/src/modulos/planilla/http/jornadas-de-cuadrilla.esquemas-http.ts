import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CLASES_DE_CUADRILLA } from '../dominio/cuadrillas/datos-de-cuadrilla.js';
import { ESTADOS_DE_JORNADA } from '../dominio/cuadrillas/datos-de-jornada.js';
import { esquemaPersonaRapida } from './trabajadores.esquemas-http.js';

const datosDeLaJornada = {
  localidadId: idObligatorio(),
  fecha: fechaObligatoria(),
  personas: z.number().int().min(1).max(1000),
  jornales: decimalOpcional(2),
  unidades: decimalOpcional(2),
  observaciones: textoOpcional(300),
};

export const esquemaJornada = z.object({
  ...datosDeLaJornada,
  cuadrillaId: idObligatorio(),
  claveDeIdempotencia: z.uuid().optional(),
});

export const esquemaCorreccionDeJornada = z.object({ ...datosDeLaJornada, motivo: textoObligatorio(300) });
export const esquemaAnulacionDeJornada = z.object({ motivo: textoObligatorio(300) });

const esquemaAsistente = z
  .object({
    trabajadorId: z.uuid().optional(),
    personaNueva: esquemaPersonaRapida.optional(),
    jornales: z.enum(['0.5', '1']),
    unidades: decimalOpcional(2),
    sePagaPor: z.enum(['dia', 'tarea', 'dia_y_tarea']).optional(),
    primerDia: fechaObligatoria().optional(),
    motivoDelPrimerDia: textoOpcional(300),
  })
  .refine((a) => (a.trabajadorId === undefined) !== (a.personaNueva === undefined), {
    message: 'Cada persona es alguien que ya existe o alguien nuevo, no las dos cosas.',
  });

export const esquemaReparto = z.object({
  repartidaEn: z.iso.datetime().nullable(),
  asistentes: z.array(esquemaAsistente).min(1).max(200),
  claveDeIdempotencia: z.uuid().optional(),
});

export const esquemaConsultaDeJornadas = z.object({
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  cuadrillaId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  grupoDePagoId: z.uuid().optional(),
  clase: z.enum(CLASES_DE_CUADRILLA).optional(),
  reparto: z.enum(['pendiente', 'repartida']).optional(),
  estado: z.enum(ESTADOS_DE_JORNADA).optional(),
});

export const esquemaRevisionDeAltas = z.object({ personas: z.array(esquemaPersonaRapida).min(1).max(200) });
export const esquemaConsultaDeFuera = z.object({ buscar: z.string().trim().min(1).max(80) });

export const esquemaConsultaDeSugeridas = z.object({ buscar: z.string().trim().max(80).optional() });
export const esquemaParamsJornada = z.object({ jornadaId: z.uuid() });

export type JornadaSolicitada = z.infer<typeof esquemaJornada>;
export type CorreccionSolicitada = z.infer<typeof esquemaCorreccionDeJornada>;
export type AnulacionSolicitada = z.infer<typeof esquemaAnulacionDeJornada>;
export type RepartoSolicitado = z.infer<typeof esquemaReparto>;
export type ConsultaDeJornadas = z.infer<typeof esquemaConsultaDeJornadas>;
export type ConsultaDeSugeridas = z.infer<typeof esquemaConsultaDeSugeridas>;
export type RevisionDeAltasSolicitada = z.infer<typeof esquemaRevisionDeAltas>;
export type ConsultaDeFuera = z.infer<typeof esquemaConsultaDeFuera>;
export type ParamsJornada = z.infer<typeof esquemaParamsJornada>;
