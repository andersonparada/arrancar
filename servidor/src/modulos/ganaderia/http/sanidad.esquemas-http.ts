import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { VIAS_DE_APLICACION } from '../dominio/aplicacion-sanitaria.js';
import { MAXIMO_DE_CABEZAS } from '../dominio/movimiento-de-lote.js';
import { UNIDADES_DE_DOSIS } from '../dominio/producto-sanitario.js';
import { esquemaDescarga } from './descarga.esquemas-http.js';
import { MAXIMO_DE_ANIMALES_POR_SOLICITUD } from './lotes.esquemas-http.js';

const claveDeCaptura = z
  .uuid()
  .nullish()
  .transform((clave) => clave ?? null);

const datosDeAplicacion = {
  animalId: idObligatorio(),
  fecha: fechaObligatoria(),
  productoId: idObligatorio(),
  motivo: textoOpcional(200),
  dosis: decimalOpcional(3),
  unidadDeDosis: opcionOpcional(UNIDADES_DE_DOSIS),
  via: opcionOpcional(VIAS_DE_APLICACION),
  aplicadoPor: textoOpcional(120),
  diasDeRetiroDeLeche: enteroOpcional(),
  diasDeRetiroDeCarne: enteroOpcional(),
  claveDeCaptura,
  descarga: esquemaDescarga,
};

/** Forma de lo que llega al registrar una aplicación; las reglas de negocio las revisa el dominio. */
export const esquemaAplicacion = z.object({ ...datosDeAplicacion, jornadaId: idOpcional() }).strict();

/** La serie de una jornada: hasta 1,000 aplicaciones por solicitud (una serie mayor va en varias). */
export const esquemaAplicacionesEnSerie = z
  .object({
    jornadaId: idOpcional(),
    aplicaciones: z.array(z.object(datosDeAplicacion).strict()).min(1).max(MAXIMO_DE_ANIMALES_POR_SOLICITUD),
  })
  .strict();

const { animalId: _animalId, ...datosSinAnimal } = datosDeAplicacion;

/** Aplicación a cabezas de un lote: va sin animal y sin jornada. */
export const esquemaAplicacionDeLote = z
  .object({
    ...datosSinAnimal,
    cabezas: z.number().int().min(1).max(MAXIMO_DE_CABEZAS),
    diasDeRetiroDeHuevos: enteroOpcional(),
  })
  .strict();

export type AplicacionDeLoteSolicitada = z.infer<typeof esquemaAplicacionDeLote>;

export const esquemaAnulacionDeAplicacion = z.object({ motivo: textoObligatorio(300) }).strict();

export const esquemaParamsAplicacion = z.object({ aplicacionId: z.uuid() });

export const esquemaParamsSanidadDelAnimal = z.object({ animalId: z.uuid() });

export const esquemaFiltroDeAplicaciones = z.object({
  animalId: z.uuid().optional(),
  loteId: z.uuid().optional(),
  productoId: z.uuid().optional(),
  jornadaId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export const esquemaFiltroDeEnRetiro = z.object({
  clase: opcionObligatoria(['leche', 'carne'] as const).optional(),
  localidadId: z.uuid().optional(),
});

export type AplicacionSolicitada = z.infer<typeof esquemaAplicacion>;
export type AplicacionesEnSerieSolicitadas = z.infer<typeof esquemaAplicacionesEnSerie>;
export type AnulacionDeAplicacionSolicitada = z.infer<typeof esquemaAnulacionDeAplicacion>;
export type ParamsAplicacion = z.infer<typeof esquemaParamsAplicacion>;
export type ParamsSanidadDelAnimal = z.infer<typeof esquemaParamsSanidadDelAnimal>;
export type FiltroDeAplicacionesSolicitado = z.infer<typeof esquemaFiltroDeAplicaciones>;
export type FiltroDeEnRetiroSolicitado = z.infer<typeof esquemaFiltroDeEnRetiro>;
