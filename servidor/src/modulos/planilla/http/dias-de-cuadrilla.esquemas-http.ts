import { z } from 'zod';
import { fechaObligatoria, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DEL_DIA_INCOMPLETO, MODOS_DE_CANTIDAD } from '../dominio/dias-de-cuadrilla/datos-del-dia.js';

const numeroDeDos = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, 'Escriba un número con hasta dos decimales.');
const horas = numeroDeDos.refine((v) => Number(v) > 0 && Number(v) <= 24, 'Las horas van de 0.01 a 24.');
const ref = z.string().min(1).max(40);

const esquemaPersona = z.strictObject({
  ref,
  trabajadorId: z.uuid(),
  situacion: z.enum(['presente', 'falto', 'permiso']),
  medioDia: z.boolean().default(false),
  causaDelDiaIncompleto: z.enum(CAUSAS_DEL_DIA_INCOMPLETO).nullable().default(null),
  horas: horas.nullable().default(null),
  horasExtra: horas.nullable().default(null),
});

const esquemaRenglon = z.strictObject({
  persona: ref,
  parte: z
    .string()
    .regex(/^(0(\.\d{1,4})?|1(\.0{1,4})?)$/)
    .nullable()
    .default(null),
  horas: horas.nullable().default(null),
  cantidad: numeroDeDos
    .refine((v) => Number(v) > 0, 'La cantidad es mayor que cero.')
    .nullable()
    .default(null),
});

const esquemaTarjeta = z.strictObject({
  formaDeLaborId: z.uuid(),
  orden: z.number().int().min(1).max(30),
  dondeTexto: textoOpcional(120),
  modoDeCantidad: z.enum(MODOS_DE_CANTIDAD).nullable().default(null),
  totalDelGrupo: numeroDeDos
    .refine((v) => Number(v) > 0, 'El total es mayor que cero.')
    .nullable()
    .default(null),
  cadaUnoEnLoSuyo: z.boolean().default(false),
  renglones: z.array(esquemaRenglon).min(1).max(100),
});

/** Estricto a propósito: un envío con un precio o un monto se rechaza, los pone el servidor (§9.1). */
export const esquemaDia = z.strictObject({
  claveDeIdempotencia: z.uuid(),
  cuadrillaId: z.uuid(),
  localidadId: z.uuid(),
  fecha: fechaObligatoria(),
  nadieTrabajo: z.boolean().default(false),
  personas: z.array(esquemaPersona).max(100),
  tarjetas: z.array(esquemaTarjeta).max(30).default([]),
});

export const esquemaConsultaDeLaPantalla = z.object({
  cuadrillaId: z.uuid(),
  localidadId: z.uuid(),
  fecha: fechaObligatoria(),
});

export type DiaSolicitado = z.infer<typeof esquemaDia>;
export type PantallaSolicitada = z.infer<typeof esquemaConsultaDeLaPantalla>;
