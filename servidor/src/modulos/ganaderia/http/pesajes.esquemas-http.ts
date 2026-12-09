import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  enteroObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { METODOS_DE_PESAJE } from '../dominio/pesaje.js';
import { MAXIMO_DE_ANIMALES_POR_SOLICITUD } from './lotes.esquemas-http.js';

const claveDeCaptura = z
  .uuid()
  .nullish()
  .transform((clave) => clave ?? null);

const datosEditables = {
  fecha: fechaObligatoria(),
  pesoKg: decimalObligatorio(2),
  metodo: opcionObligatoria(METODOS_DE_PESAJE).default('bascula'),
  condicionCorporal: decimalOpcional(1),
};

/** Forma de lo que llega al registrar un pesaje; las reglas de negocio las revisa el dominio. */
export const esquemaPesaje = z
  .object({ animalId: idObligatorio(), ...datosEditables, jornadaId: idOpcional(), claveDeCaptura })
  .strict();

/** Corregir un pesaje: el animal y la jornada no cambian. */
export const esquemaEdicionDePesaje = z.object(datosEditables).strict();

/** La serie de una jornada: hasta 1,000 pesajes por solicitud (una serie mayor va en varias). */
export const esquemaPesajesEnSerie = z
  .object({
    jornadaId: idOpcional(),
    pesajes: z
      .array(z.object({ animalId: idObligatorio(), ...datosEditables, claveDeCaptura }).strict())
      .min(1)
      .max(MAXIMO_DE_ANIMALES_POR_SOLICITUD),
  })
  .strict();

export const esquemaParamsPesaje = z.object({ pesajeId: z.uuid() });

export const esquemaParamsPesosDelAnimal = z.object({ animalId: z.uuid() });

export const esquemaFiltroDePesajes = z.object({
  animalId: z.uuid().optional(),
  jornadaId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

const datosDePesajeDeLote = {
  fecha: fechaObligatoria(),
  cabezasPesadas: enteroObligatorio(),
  pesoTotalKg: decimalObligatorio(2),
  observaciones: textoOpcional(300),
};

/** El peso de un grupo de cabezas de un lote: todas las del lote o una muestra. */
export const esquemaPesajeDeLote = z.object(datosDePesajeDeLote).strict();

export const esquemaParamsLoteConPesajes = z.object({ loteId: z.uuid() });

export const esquemaParamsPesajeDeLote = z.object({ pesajeId: z.uuid() });

export type PesajeSolicitado = z.infer<typeof esquemaPesaje>;
export type EdicionDePesajeSolicitada = z.infer<typeof esquemaEdicionDePesaje>;
export type PesajesEnSerieSolicitados = z.infer<typeof esquemaPesajesEnSerie>;
export type ParamsPesaje = z.infer<typeof esquemaParamsPesaje>;
export type ParamsPesosDelAnimal = z.infer<typeof esquemaParamsPesosDelAnimal>;
export type FiltroDePesajesSolicitado = z.infer<typeof esquemaFiltroDePesajes>;
export type PesajeDeLoteSolicitado = z.infer<typeof esquemaPesajeDeLote>;
export type ParamsLoteConPesajes = z.infer<typeof esquemaParamsLoteConPesajes>;
export type ParamsPesajeDeLote = z.infer<typeof esquemaParamsPesajeDeLote>;
