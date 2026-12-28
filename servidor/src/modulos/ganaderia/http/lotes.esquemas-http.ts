import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ESPECIES } from '../dominio/especies.js';
import { PROPIEDADES } from '../dominio/datos-del-animal.js';
import { FINALIDADES_DE_LOTE } from '../dominio/finalidades-de-lote.js';
import { MANEJOS_DE_LOTE } from '../dominio/manejo-de-lote.js';

/** El máximo de animales por solicitud (CWE-770): un lote mayor se mueve en varias, o por `loteId`. */
export const MAXIMO_DE_ANIMALES_POR_SOLICITUD = 1000;

/** Sin dato, el lote se queda como estaba (al crearlo, por animal). */
const datosDeManejo = {
  // Una celda vacía del Excel llega como nulo.
  manejo: z
    .enum(MANEJOS_DE_LOTE)
    .nullish()
    .transform((manejo) => manejo ?? undefined),
  propiedad: z.enum(PROPIEDADES).nullable().optional(),
  propietarioId: z.uuid().nullable().optional(),
  propietario: z.string().trim().min(1).max(150).nullable().optional(),
  porcentajePropio: z
    .string()
    .regex(/^\d{1,2}(\.\d{1,2})?$/, 'Escriba el porcentaje con hasta dos decimales.')
    .nullable()
    .optional(),
  lineaGenetica: z.string().trim().max(80).nullable().optional(),
};

/** Lo que se corrige de un lote; las reglas de negocio las revisa el dominio. */
export const esquemaEdicionDeLote = z
  .object({
    codigo: textoObligatorio(20),
    nombre: textoObligatorio(120),
    finalidad: opcionObligatoria(FINALIDADES_DE_LOTE),
    fechaDeInicio: fechaObligatoria(),
    pesoMetaKg: decimalOpcional(2),
    gdpMetaKg: decimalOpcional(3),
    fechaObjetivo: fechaOpcional(),
    observaciones: textoOpcional(500),
    // Sin dato (Excel, o quien no ve instalaciones), el lote se queda como estaba.
    instalacionId: z.uuid().nullable().optional(),
    ...datosDeManejo,
  })
  .strict();

/** Lo que llega al registrar un lote: lo mismo y, además, su finca y su especie, que ya no cambian. */
export const esquemaLote = esquemaEdicionDeLote.extend({
  localidadId: idObligatorio(),
  especie: opcionObligatoria(ESPECIES),
});

export const esquemaParamsLote = z.object({ loteId: z.uuid() });

export const esquemaFiltroDeLotes = z.object({
  localidadId: z.uuid().optional(),
  estado: z.enum(['abierto', 'cerrado']).optional(),
});

export const esquemaAnimalesEnLote = z
  .object({
    animalIds: z.array(z.uuid()).min(1).max(MAXIMO_DE_ANIMALES_POR_SOLICITUD),
    fecha: fechaObligatoria(),
  })
  .strict();

export const esquemaCierreDeLote = z.object({ fecha: fechaObligatoria() }).strict();

export type LoteSolicitado = z.infer<typeof esquemaLote>;
export type EdicionDeLoteSolicitada = z.infer<typeof esquemaEdicionDeLote>;
export type ParamsLote = z.infer<typeof esquemaParamsLote>;
export type FiltroDeLotesSolicitado = z.infer<typeof esquemaFiltroDeLotes>;
export type AnimalesEnLoteSolicitados = z.infer<typeof esquemaAnimalesEnLote>;
export type CierreDeLoteSolicitado = z.infer<typeof esquemaCierreDeLote>;
