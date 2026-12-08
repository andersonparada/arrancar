import { z } from 'zod';
import { FORMA_DE_CLAVE_DE_PLANTILLA } from '../dominio/formatos-de-cheque/clave-de-plantilla.js';
import { FORMA_DE_HUELLA } from '../dominio/formatos-de-cheque/huella-del-formato.js';

/** Lo que reciben las rutas que guardan un formato o un ajuste (S-9; el de Fastify es 1 MiB). */
export const LIMITE_DE_CUERPO_DE_FORMATO = 32 * 1024;

/**
 * Lo que llega al crear o cambiar un formato. Los ajustes se revisan completos contra el esquema estricto
 * (`resolverFormato`): aquí solo se pide que sean un objeto.
 */
export const esquemaFormatoDeCheque = z.object({
  nombre: z.string().trim().min(1, 'Escriba el nombre del formato.').max(80),
  base: z.string().regex(FORMA_DE_CLAVE_DE_PLANTILLA, 'Elija una base de cheque.'),
  ajustes: z.record(z.string(), z.unknown()).default({}),
});

/** La versión de la base a la que pasa el formato: debe ser la última activa (lo revisa el servidor, S-5). */
export const esquemaAdopcionDeVersion = z.object({ version: z.number().int().min(1) });

/** La huella de la hoja de prueba que se imprimió: se compara con la del formato actual. */
export const esquemaConfirmacionDeLaPrueba = z.object({ huella: z.string().regex(FORMA_DE_HUELLA) });

/** Quien elimina un formato deja su motivo en la auditoría. */
export const esquemaEliminacionDeFormatoDeCheque = z.object({ motivo: z.string().trim().min(1).max(500) });

export const esquemaParamsFormatoDeCheque = z.object({ formatoId: z.uuid() });
export const esquemaParamsPlantillaDeCheque = z.object({ clave: z.string().regex(FORMA_DE_CLAVE_DE_PLANTILLA) });

export type FormatoDeChequeSolicitado = z.infer<typeof esquemaFormatoDeCheque>;
export type AdopcionDeVersionSolicitada = z.infer<typeof esquemaAdopcionDeVersion>;
export type ConfirmacionDeLaPruebaSolicitada = z.infer<typeof esquemaConfirmacionDeLaPrueba>;
export type EliminacionDeFormatoDeCheque = z.infer<typeof esquemaEliminacionDeFormatoDeCheque>;
export type ParamsFormatoDeCheque = z.infer<typeof esquemaParamsFormatoDeCheque>;
export type ParamsPlantillaDeCheque = z.infer<typeof esquemaParamsPlantillaDeCheque>;
