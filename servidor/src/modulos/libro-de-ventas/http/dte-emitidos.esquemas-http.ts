import { z } from 'zod';
import { textoObligatorio, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_DE_DTE } from '../dominio/bandeja/estado-de-dte.js';
import { CLASES_FISCALES } from '../dominio/calculo-de-lineas.js';
import { TIPOS_DTE } from '../dominio/tipos-de-documento.js';
import { exigirVentasDeLaLiga } from '../../core/compartido/http/ventas-de-la-liga.js';
import { camposDeLaLiga } from './documentos.esquemas-http.js';

const LIMITE_POR_OMISION = 50;
const LIMITE_MAXIMO = 200;
/** Filas que se completan o descartan en una solicitud. */
const MAXIMO_DE_FILAS_A_COMPLETAR = 500;
/** Filas que se registran en una solicitud: cada una es un registro completo. */
export const MAXIMO_DE_FILAS_A_REGISTRAR = 100;

export const esquemaParamsDeDte = z.object({ dteId: z.uuid() });

const idsHasta = (maximo: number) => z.array(z.uuid()).min(1).max(maximo);

/** Filtros y página de la bandeja: `desde` y `hasta` miden la fecha de emisión (incluidas). */
export const esquemaFiltroDeDteEmitidos = z.object({
  estado: z.enum(ESTADOS_DE_DTE).optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  busqueda: z.string().trim().max(60).optional(),
  tipoDte: z.enum(TIPOS_DTE).optional(),
  loteId: z.uuid().optional(),
  estadoSat: z.enum(['vigente', 'anulado']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(LIMITE_MAXIMO).default(LIMITE_POR_OMISION),
});

/** Lo que cambia el borrador de las filas: lo que no viene no se toca y `null` lo deja sin completar. */
const esquemaCambiosAlBorrador = z.strictObject({
  clienteId: z.uuid().nullable().optional(),
  conceptoDeIngresoId: z.uuid().nullable().optional(),
  tipoDeLinea: z.enum(['bien', 'servicio']).nullable().optional(),
  claseFiscal: z.enum(CLASES_FISCALES).nullable().optional(),
  destino: z.enum(['cuentas-por-cobrar', 'ninguno']).nullable().optional(),
  documentoAfectadoId: z.uuid().nullable().optional(),
});

export const esquemaCompletarDteEmitidos = z.object({
  ids: idsHasta(MAXIMO_DE_FILAS_A_COMPLETAR),
  cambios: esquemaCambiosAlBorrador.default({}),
  /** Los campos que se llenan con la propuesta de cada fila, por ejemplo `conceptoDeIngresoId` («Usar el último concepto»). */
  aplicarPropuestas: z
    .array(z.enum(['clienteId', 'conceptoDeIngresoId', 'claseFiscal']))
    .max(3)
    .default([]),
});

/** Lo que el usuario confirmó del cliente nuevo de un NIT; mismos límites que el formulario de Terceros. */
const esquemaClienteNuevo = z.discriminatedUnion('tipoDePersona', [
  z.strictObject({
    tipoDePersona: z.literal('individual'),
    nombres: textoObligatorio(80),
    apellidos: textoOpcional(80),
  }),
  z.strictObject({ tipoDePersona: z.literal('juridica'), razonSocial: textoObligatorio(150) }),
]);

/** La clave es el NIT del receptor tal como viene en la fila (`nitReceptor`). */
const esquemaClientesNuevos = z
  .record(z.string().max(40), esquemaClienteNuevo)
  .refine((r) => Object.keys(r).length <= MAXIMO_DE_FILAS_A_REGISTRAR, 'Demasiados clientes nuevos.')
  .default({});

export const esquemaRegistrarDteEmitidos = z.object({
  ids: idsHasta(MAXIMO_DE_FILAS_A_REGISTRAR),
  clientesNuevos: esquemaClientesNuevos,
  /** Lo contestado por fila; la que lo necesite y no venga queda pendiente. */
  respuestas: z
    .array(z.object({ id: z.uuid(), ...camposDeLaLiga }).superRefine(exigirVentasDeLaLiga))
    .max(MAXIMO_DE_FILAS_A_REGISTRAR)
    .default([]),
});

export const esquemaDescartarDteEmitidos = z.object({
  ids: idsHasta(MAXIMO_DE_FILAS_A_COMPLETAR),
  motivo: z.string().trim().min(1, 'Campo obligatorio.'),
});

export type ParamsDeDte = z.infer<typeof esquemaParamsDeDte>;
export type FiltroDeDteEmitidosSolicitado = z.output<typeof esquemaFiltroDeDteEmitidos>;
export type CompletarDteEmitidosSolicitado = z.output<typeof esquemaCompletarDteEmitidos>;
export type RegistrarDteEmitidosSolicitado = z.output<typeof esquemaRegistrarDteEmitidos>;
export type DescartarDteEmitidosSolicitado = z.output<typeof esquemaDescartarDteEmitidos>;
