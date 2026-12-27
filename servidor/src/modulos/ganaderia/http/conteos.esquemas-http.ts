import { z } from 'zod';
import {
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ALCANCES_DE_CONTEO, ESTADOS_DE_CONTEO } from '../dominio/conteo.js';
import { PROPIEDADES } from '../dominio/datos-del-animal.js';
import { ESPECIES } from '../dominio/especies.js';

/** Forma de lo que llega al abrir un conteo; las reglas de negocio las revisa el dominio. */
export const esquemaConteo = z
  .object({
    localidadId: idObligatorio(),
    fecha: fechaObligatoria(),
    alcance: opcionObligatoria(ALCANCES_DE_CONTEO).optional(),
    responsable: textoObligatorio(120),
    jornadaId: idOpcional(),
    observaciones: textoOpcional(500),
  })
  .strict();

const esquemaLineaDeConteo = z
  .object({
    loteId: idOpcional(),
    parcelaId: idOpcional(),
    especie: opcionObligatoria(ESPECIES),
    categoria: textoObligatorio(40),
    propiedad: opcionObligatoria(PROPIEDADES),
    cabezasContadas: z.number().int('Escriba un número entero.').min(0).max(1000000),
  })
  .strict();

export const esquemaLineasDeConteo = z
  .object({
    alcance: opcionObligatoria(ALCANCES_DE_CONTEO).optional(),
    lineas: z.array(esquemaLineaDeConteo).max(1000),
  })
  .strict();

export const esquemaAnimalesContados = z.object({ animalIds: z.array(idObligatorio()).max(5000) }).strict();

export const esquemaAnulacionDeConteo = z.object({ motivo: textoObligatorio(300) }).strict();

const datosDeFaltante = {
  tipo: opcionObligatoria(['extravio', 'robo']),
  detalleDeCausa: textoOpcional(300),
  observaciones: textoOpcional(500),
};

const cabezasDeUnLote = {
  loteId: z.uuid(),
  categoria: textoObligatorio(40),
  cabezas: z.number().int('Escriba un número entero.').min(1).max(1000000),
  claveDeCaptura: z.uuid(),
};

/** El faltante es de un animal o de cabezas de un lote. */
export const esquemaFaltante = z.union([
  z.object({ animalId: idObligatorio(), ...datosDeFaltante }).strict(),
  z.object({ ...cabezasDeUnLote, ...datosDeFaltante }).strict(),
]);

export const esquemaSobrante = z.object({ ...cabezasDeUnLote, detalle: textoOpcional(300) }).strict();

export const esquemaParamsConteo = z.object({ conteoId: z.uuid() });

export const esquemaParamsAnimalContado = z.object({ conteoId: z.uuid(), animalId: z.uuid() });

export const esquemaFiltroDeConteos = z.object({
  localidadId: z.uuid().optional(),
  estado: opcionObligatoria(ESTADOS_DE_CONTEO).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type ConteoSolicitado = z.infer<typeof esquemaConteo>;
export type LineasDeConteoSolicitadas = z.infer<typeof esquemaLineasDeConteo>;
export type AnimalesContadosSolicitados = z.infer<typeof esquemaAnimalesContados>;
export type AnulacionDeConteoSolicitada = z.infer<typeof esquemaAnulacionDeConteo>;
export type FaltanteSolicitado = z.infer<typeof esquemaFaltante>;
export type SobranteSolicitado = z.infer<typeof esquemaSobrante>;
export type ParamsAnimalContado = z.infer<typeof esquemaParamsAnimalContado>;
export type ParamsConteo = z.infer<typeof esquemaParamsConteo>;
export type FiltroDeConteosSolicitado = z.infer<typeof esquemaFiltroDeConteos>;
