import { z } from 'zod';
import {
  decimalOpcional,
  enteroObligatorio,
  enteroOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { SEXOS } from '../dominio/datos-del-animal.js';
import { SIN_DESTETADOS } from '../dominio/destete-de-camada.js';
import { METODOS_DE_DIAGNOSTICO, RESULTADOS_DE_DIAGNOSTICO } from '../dominio/diagnostico.js';
import { METODOS_DE_PESAJE } from '../dominio/pesaje.js';
import { TIPOS_DE_PARTO } from '../dominio/parto.js';
import { TIPOS_DE_SERVICIO } from '../dominio/servicio.js';

const claveDeCaptura = z
  .uuid()
  .nullish()
  .transform((clave) => clave ?? null);

/** Forma de lo que llega al registrar un servicio; las reglas de negocio las revisa el dominio. */
export const esquemaServicio = z
  .object({
    hembraId: idObligatorio(),
    fecha: fechaObligatoria(),
    tipo: opcionObligatoria(TIPOS_DE_SERVICIO).default('monta_natural'),
    toroId: idOpcional(),
    toroExterno: textoOpcional(120),
    responsable: textoOpcional(120),
    jornadaId: idOpcional(),
    claveDeCaptura,
    otroCelo: z.boolean().default(false),
  })
  .strict();

/** Forma de lo que llega al registrar un diagnóstico de preñez. */
export const esquemaDiagnostico = z
  .object({
    hembraId: idObligatorio(),
    fecha: fechaObligatoria(),
    metodo: opcionObligatoria(METODOS_DE_DIAGNOSTICO).default('palpacion'),
    resultado: opcionObligatoria(RESULTADOS_DE_DIAGNOSTICO),
    diasDeGestacion: enteroOpcional(),
    servicioId: idOpcional(),
    jornadaId: idOpcional(),
    claveDeCaptura,
  })
  .strict();

/** Las crías vivas se dan una por una (un parto de bovinos o búfalos pasa de cuatro crías rara vez; el tope lo pone el dominio). */
const esquemaCria = z
  .object({
    sexo: opcionObligatoria(SEXOS),
    arete: textoOpcional(20),
    nombre: textoOpcional(60),
    pesoAlNacerKg: decimalOpcional(2),
  })
  .strict();

/** Forma de lo que llega al registrar un parto; el máximo de crías por especie lo revisa el dominio. */
export const esquemaParto = z
  .object({
    madreId: idObligatorio(),
    fecha: fechaObligatoria(),
    tipo: opcionObligatoria(TIPOS_DE_PARTO).default('normal'),
    criasMuertas: enteroObligatorio().default(0),
    criasMomificadas: enteroObligatorio().default(0),
    servicioId: idOpcional(),
    claveDeCaptura,
    crias: z.array(esquemaCria).max(30).default([]),
  })
  .strict();

/** Forma de lo que llega al registrar la camada de una cerda: los lechones se cuentan, no van uno por uno. */
export const esquemaCamada = z
  .object({
    madreId: idObligatorio(),
    fecha: fechaObligatoria(),
    tipo: opcionObligatoria(TIPOS_DE_PARTO).default('normal'),
    criasVivas: enteroObligatorio(),
    criasMuertas: enteroObligatorio().default(0),
    criasMomificadas: enteroObligatorio().default(0),
    pesoTotalKg: decimalOpcional(2),
    loteId: idOpcional(),
    servicioId: idOpcional(),
    claveDeCaptura,
  })
  .strict();

/** Forma de lo que llega al destetar la camada de una cerda. */
export const esquemaDesteteDeCamada = z
  .object({
    partoId: idObligatorio(),
    fecha: fechaObligatoria(),
    cabezas: enteroObligatorio(),
    pesoTotalKg: decimalOpcional(2),
    sinDestetados: z
      .enum(SIN_DESTETADOS)
      .nullish()
      .transform((motivo) => motivo ?? null),
    loteDeOrigenId: idOpcional(),
    loteDeDestinoId: idOpcional(),
    claveDeCaptura: z.uuid(),
  })
  .strict();

export const esquemaAnulacionDeParto = z.object({ motivo: textoObligatorio(300) }).strict();

export const esquemaSecado = z.object({ fecha: fechaObligatoria() }).strict();

export const esquemaDestete = z
  .object({
    fecha: fechaObligatoria(),
    pesoKg: decimalOpcional(2),
    metodoDelPeso: opcionObligatoria(METODOS_DE_PESAJE).default('bascula'),
  })
  .strict();

export const esquemaParamsDesteteDeCamada = z.object({ desteteId: z.uuid() });
export const esquemaParamsServicio = z.object({ servicioId: z.uuid() });
export const esquemaParamsDiagnostico = z.object({ diagnosticoId: z.uuid() });
export const esquemaParamsParto = z.object({ partoId: z.uuid() });
export const esquemaParamsAnimalConReproduccion = z.object({ animalId: z.uuid() });

export const esquemaFiltroDeEventosDeReproduccion = z.object({
  hembraId: z.uuid().optional(),
  jornadaId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export const esquemaFiltroDePartos = z.object({
  madreId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type ServicioSolicitado = z.infer<typeof esquemaServicio>;
export type DiagnosticoSolicitado = z.infer<typeof esquemaDiagnostico>;
export type PartoSolicitado = z.infer<typeof esquemaParto>;
export type DesteteDeCamadaSolicitado = z.infer<typeof esquemaDesteteDeCamada>;
export type ParamsDesteteDeCamada = z.infer<typeof esquemaParamsDesteteDeCamada>;
export type CamadaSolicitada = z.infer<typeof esquemaCamada>;
export type AnulacionDePartoSolicitada = z.infer<typeof esquemaAnulacionDeParto>;
export type SecadoSolicitado = z.infer<typeof esquemaSecado>;
export type DesteteSolicitado = z.infer<typeof esquemaDestete>;
export type ParamsServicio = z.infer<typeof esquemaParamsServicio>;
export type ParamsDiagnostico = z.infer<typeof esquemaParamsDiagnostico>;
export type ParamsParto = z.infer<typeof esquemaParamsParto>;
export type ParamsAnimalConReproduccion = z.infer<typeof esquemaParamsAnimalConReproduccion>;
export type FiltroDeEventosSolicitado = z.infer<typeof esquemaFiltroDeEventosDeReproduccion>;
export type FiltroDePartosSolicitado = z.infer<typeof esquemaFiltroDePartos>;
