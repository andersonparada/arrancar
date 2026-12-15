import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { DESTINOS_DE_CONTROL } from '../dominio/control-lechero.js';
import { ESPECIES } from '../dominio/especies.js';
import { TURNOS_DE_ORDENO } from '../dominio/ordeno.js';
import { MAXIMO_DE_ANIMALES_POR_SOLICITUD } from './lotes.esquemas-http.js';

/** Un ordeño no tiene más compradores que esto el mismo día y turno. */
const MAXIMO_DE_ENTREGAS = 50;

const claveDeCaptura = z
  .uuid()
  .nullish()
  .transform((clave) => clave ?? null);

/** Litros de un destino: si falta, es cero. */
const litrosDeDestino = () => decimalOpcional(2).transform((litros) => litros ?? '0');

const entrega = z
  .object({
    compradorId: idOpcional(),
    comprador: textoOpcional(150),
    litros: decimalObligatorio(2),
    referencia: textoOpcional(60),
  })
  .strict();

const datosDelOrdeno = {
  fecha: fechaObligatoria(),
  especie: opcionObligatoria(ESPECIES).default('bovino'),
  turno: opcionObligatoria(TURNOS_DE_ORDENO),
  hembrasOrdenadas: enteroOpcional(),
  litrosTotales: decimalObligatorio(2),
  litrosEntregados: litrosDeDestino(),
  litrosATerneros: litrosDeDestino(),
  litrosConsumoInterno: litrosDeDestino(),
  litrosDescartados: litrosDeDestino(),
  litrosMerma: litrosDeDestino(),
  observaciones: textoOpcional(300),
  entregas: z.array(entrega).max(MAXIMO_DE_ENTREGAS).default([]),
};

/** Forma de lo que llega al registrar un ordeño; las reglas de negocio las revisa el dominio. */
export const esquemaOrdeno = z.object({ localidadId: idObligatorio(), ...datosDelOrdeno, claveDeCaptura }).strict();

/** Corregir un ordeño: cambia cualquier dato menos su finca. */
export const esquemaCorreccionDeOrdeno = z.object(datosDelOrdeno).strict();

export const esquemaParamsOrdeno = z.object({ ordenoId: z.uuid() });

export const esquemaFiltroDeOrdenos = z.object({
  localidadId: z.uuid().optional(),
  especie: opcionObligatoria(ESPECIES).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

/** Quien vende leche de una hembra en retiro dice por qué (10 a 300 caracteres); la solicitud nunca trae `retiroForzado`. */
export const forzarRetiro = z
  .object({ motivo: z.string().trim().min(10, 'Escriba al menos 10 caracteres.').max(300) })
  .strict()
  .nullish()
  .transform((forzado) => forzado ?? null);

const datosEditablesDelControl = {
  fecha: fechaObligatoria(),
  litros: decimalObligatorio(2),
  destino: opcionObligatoria(DESTINOS_DE_CONTROL).default('venta'),
  forzarRetiro,
};

/** Forma de lo que llega al registrar el control de una hembra. */
export const esquemaControlLechero = z
  .object({ hembraId: idObligatorio(), ...datosEditablesDelControl, jornadaId: idOpcional(), claveDeCaptura })
  .strict();

/** Corregir un control: la hembra y la jornada no cambian. */
export const esquemaCorreccionDeControl = z.object(datosEditablesDelControl).strict();

/** La serie de una jornada: hasta 1,000 controles por solicitud (una serie mayor va en varias). */
export const esquemaControlesEnSerie = z
  .object({
    jornadaId: idOpcional(),
    controles: z
      .array(z.object({ hembraId: idObligatorio(), ...datosEditablesDelControl, claveDeCaptura }).strict())
      .min(1)
      .max(MAXIMO_DE_ANIMALES_POR_SOLICITUD),
  })
  .strict();

export const esquemaParamsControl = z.object({ controlId: z.uuid() });

export const esquemaFiltroDeControles = z.object({
  hembraId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  jornadaId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export const esquemaFiltroDelBalance = z.object({
  desde: fechaObligatoria(),
  hasta: fechaObligatoria(),
  localidadId: z.uuid().optional(),
  especie: opcionObligatoria(ESPECIES).optional(),
  compradorId: z.uuid().optional(),
  periodo: opcionObligatoria(['quincena', 'mes'] as const).default('mes'),
});

export type OrdenoSolicitado = z.infer<typeof esquemaOrdeno>;
export type CorreccionDeOrdenoSolicitada = z.infer<typeof esquemaCorreccionDeOrdeno>;
export type ParamsOrdeno = z.infer<typeof esquemaParamsOrdeno>;
export type FiltroDeOrdenosSolicitado = z.infer<typeof esquemaFiltroDeOrdenos>;
export type ControlLecheroSolicitado = z.infer<typeof esquemaControlLechero>;
export type CorreccionDeControlSolicitada = z.infer<typeof esquemaCorreccionDeControl>;
export type ControlesEnSerieSolicitados = z.infer<typeof esquemaControlesEnSerie>;
export type ParamsControl = z.infer<typeof esquemaParamsControl>;
export type FiltroDeControlesSolicitado = z.infer<typeof esquemaFiltroDeControles>;
export type FiltroDelBalanceSolicitado = z.infer<typeof esquemaFiltroDelBalance>;
