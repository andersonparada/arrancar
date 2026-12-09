import { z } from 'zod';
import { FORMA_DE_CLAVE_DE_PLANTILLA } from '../dominio/formatos-de-cheque/clave-de-plantilla.js';

/** Lo que reciben las rutas que cargan un formato o un ajuste (publicar, crear): 32 KB, no el 1 MiB de Fastify (S-9). */
export const LIMITE_DEL_CUERPO_DE_PLANTILLA = 32 * 1024;

const clave = z.string().regex(FORMA_DE_CLAVE_DE_PLANTILLA, 'La clave usa minúsculas, dígitos y «_» (3 a 40).');
const nombre = z.string().trim().min(1, 'Escriba el nombre.').max(80);
const descripcion = z.string().trim().min(1, 'Escriba la descripción.').max(300);
const motivo = z.string().trim().min(1, 'Escriba el motivo.').max(300);
/** El formato se revisa completo con el esquema estricto en el caso de uso: aquí solo se pide un objeto. */
const formato = z.record(z.string(), z.unknown());

export const esquemaPlantillaNueva = z.strictObject({
  clave,
  nombre,
  descripcion,
  formato: formato.optional(),
  copiaDe: clave.optional(),
});

export const esquemaVersionNueva = z.strictObject({
  basadaEn: z.number().int().min(1),
  nombre,
  descripcion,
  formato,
  motivo,
});

export const esquemaMotivoDePlantilla = z.strictObject({ motivo });

export const esquemaParamsDeBase = z.object({ clave });
export const esquemaParamsDeVersion = z.object({ clave, numero: z.coerce.number().int().min(1) });

export type PlantillaNuevaSolicitada = z.infer<typeof esquemaPlantillaNueva>;
export type VersionNuevaSolicitada = z.infer<typeof esquemaVersionNueva>;
export type MotivoDePlantilla = z.infer<typeof esquemaMotivoDePlantilla>;
export type ParamsDeBase = z.infer<typeof esquemaParamsDeBase>;
export type ParamsDeVersion = z.infer<typeof esquemaParamsDeVersion>;
