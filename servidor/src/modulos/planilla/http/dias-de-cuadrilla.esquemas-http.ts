import { z } from 'zod';
import { fechaObligatoria, fechaOpcional, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaPersonaRapida } from './trabajadores.esquemas-http.js';
import {
  CAUSAS_DEL_DIA_INCOMPLETO,
  MODOS_DE_CANTIDAD,
  SITUACIONES_DEL_DIA,
} from '../dominio/dias-de-cuadrilla/datos-del-dia.js';

const numeroDeDos = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, 'Escriba un número con hasta dos decimales.');
const horas = numeroDeDos.refine((v) => Number(v) > 0 && Number(v) <= 24, 'Las horas van de 0.01 a 24.');
const horasCortas = numeroDeDos.refine(
  (v) => Number(v) > 0 && Number(v) < 8,
  'Las horas del día corto van de más de 0 a menos de 8.',
);
const ref = z.string().min(1).max(40);

const esquemaPersona = z.strictObject({
  ref,
  /** Con su ficha, o como persona nueva (con los datos del alta rápida); uno de los dos. */
  trabajadorId: z.uuid().optional(),
  personaNueva: esquemaPersonaRapida.optional(),
  primerDia: fechaOpcional().transform((v) => v ?? undefined),
  motivoDelPrimerDia: textoOpcional(300),
  situacion: z.enum(SITUACIONES_DEL_DIA),
  medioDia: z.boolean().default(false),
  causaDelDiaIncompleto: z.enum(CAUSAS_DEL_DIA_INCOMPLETO).nullable().default(null),
  /** «Vino unas horas»: menos que su jornada (lo revisa el dominio). */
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

const esquemaLugar = z.strictObject({
  cicloId: z.uuid().nullable(),
  /** Vacía: toda la siembra. Sin ella, falta decir en qué parte. */
  lugares: z
    .array(
      z.strictObject({
        tipo: z.enum(['parcela', 'zona']),
        id: z.uuid(),
        areaM2: numeroDeDos.nullable().default(null),
        cantidad: numeroDeDos.nullable().default(null),
      }),
    )
    .max(20)
    .optional(),
});

const esquemaTarjeta = z.strictObject({
  formaDeLaborId: z.uuid(),
  orden: z.number().int().min(1).max(30),
  dondeTexto: textoOpcional(120),
  lugar: esquemaLugar.nullable().default(null),
  general: z.boolean().optional(),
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
  /** El horario corto con que se anota; el servidor lo compara con el suyo. */
  horasDelDiaCorto: horasCortas.nullable().default(null),
  personas: z.array(esquemaPersona).max(100),
  tarjetas: z.array(esquemaTarjeta).max(30).default([]),
});

const motivo = z.string().trim().min(10, 'Escriba el motivo (al menos 10 letras).').max(300);

/** El día completo, con la versión que se abrió; la cuadrilla, la finca y la fecha no se cambian. */
export const esquemaCorreccion = esquemaDia
  .omit({ cuadrillaId: true, localidadId: true, fecha: true })
  .extend({ version: z.number().int().min(1), motivo: motivo.nullable().default(null) });

export const esquemaAnulacion = z.strictObject({ motivo });

const montoPositivo = numeroDeDos.refine((v) => Number(v) > 0, 'El monto es mayor que cero.');

/** «Se pagó aparte» señala el monto que ya existe o escribe el concepto y el monto. */
export const esquemaAtencion = z.union([
  z.strictObject({ atencion: z.literal('pagada_como_extra'), motivo }),
  z.strictObject({
    atencion: z.literal('pagada_con_recargo'),
    motivo,
    horas: z
      .string()
      .regex(/^\d{1,2}(\.\d{1,2})?$/, 'Escriba las horas con hasta dos decimales.')
      .optional(),
  }),
  z.strictObject({ atencion: z.literal('pagada_aparte'), motivo, novedadId: z.uuid() }),
  z.strictObject({ atencion: z.literal('pagada_aparte'), motivo, conceptoId: z.uuid(), monto: montoPositivo }),
]);

export const esquemaConsultaDeFaltas = z.object({
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  grupoDePagoId: z.uuid().optional(),
});

export const esquemaSinTrabajo = z.strictObject({ motivo });

export const esquemaConsultaDeLaPantalla = z.object({
  cuadrillaId: z.uuid(),
  localidadId: z.uuid(),
  fecha: fechaObligatoria(),
});

export const esquemaConsultaDeAsuetos = z.object({ cuadrillaId: z.uuid(), desde: fechaObligatoria() });
/** La cuadrilla y el día abierto: se mira la semana que termina en él. */
export const esquemaConsultaDeDiasPorAnotar = z.object({ cuadrillaId: z.uuid(), fecha: fechaObligatoria() });

/** Lo que no se terminó de escribir: sin precios, sin DPI y, de una persona nueva, solo su nombre. */
const esquemaContenido = z
  .strictObject({
    nadieTrabajo: z.boolean().default(false),
    horasDelDiaCorto: horasCortas.nullable().default(null),
    personas: z
      .array(
        esquemaPersona.omit({ personaNueva: true, primerDia: true, motivoDelPrimerDia: true }).extend({
          personaNueva: z
            .strictObject({ nombres: z.string().max(80), apellidos: z.string().max(80).default('') })
            .optional(),
          /** Las horas de más como se escribieron, antes de descontar las que caben en la jornada de ahora. */
          extraEscrita: z.strictObject({ horas, jornada: z.number().positive().max(24) }).optional(),
        }),
      )
      .max(100),
    tarjetas: z
      .array(esquemaTarjeta.extend({ renglones: z.array(esquemaRenglon).max(100) }))
      .max(30)
      .default([]),
  })
  .refine(
    (contenido) => Buffer.byteLength(JSON.stringify(contenido)) <= 56_000,
    'El borrador es demasiado grande: guarde el día.',
  );

export const esquemaBorrador = z.strictObject({
  cuadrillaId: z.uuid(),
  localidadId: z.uuid(),
  fecha: fechaObligatoria(),
  contenido: esquemaContenido,
  versionBase: z.number().int().min(1).nullable().default(null),
});

export const esquemaConsultaDeFueraDelDia = z.object({
  buscar: z.string().trim().max(80).default(''),
  fecha: fechaObligatoria(),
});

export const esquemaConsultaDePersonasDelDia = esquemaConsultaDeLaPantalla.extend({
  buscar: z.string().trim().max(80).default(''),
});

export const esquemaDuplicadosDelDia = z.object({ personas: z.array(esquemaPersonaRapida).min(1).max(100) });

export type BorradorSolicitado = z.infer<typeof esquemaBorrador>;
export type ConsultaDePersonasDelDia = z.infer<typeof esquemaConsultaDePersonasDelDia>;
export type ConsultaDeFueraDelDia = z.infer<typeof esquemaConsultaDeFueraDelDia>;
export type DuplicadosDelDia = z.infer<typeof esquemaDuplicadosDelDia>;
export type DiaSolicitado = z.infer<typeof esquemaDia>;
export type ConsultaDeAsuetosDeLaSemana = z.infer<typeof esquemaConsultaDeAsuetos>;
export type ConsultaDeDiasPorAnotar = z.infer<typeof esquemaConsultaDeDiasPorAnotar>;
export type PantallaSolicitada = z.infer<typeof esquemaConsultaDeLaPantalla>;
export type CorreccionSolicitada = z.infer<typeof esquemaCorreccion>;
export type AnulacionSolicitada = z.infer<typeof esquemaAnulacion>;
export type ConsultaDeFaltas = z.infer<typeof esquemaConsultaDeFaltas>;
export type AtencionSolicitada = z.infer<typeof esquemaAtencion>;
export type SinTrabajoSolicitado = z.infer<typeof esquemaSinTrabajo>;
