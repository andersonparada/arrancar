import { z } from 'zod';
import {
  CAUSAS_DE_DESCARTE,
  MEDIOS_DEL_PAGO_SUSTITUTO,
  NATURALEZAS_DE_DEUDA,
} from '../dominio/cheques-de-apertura-anulados.js';
import { TIPOS_DE_DOCUMENTO } from '../dominio/tipos-de-documento.js';

export const esquemaParamsDeChequeAnulado = z.object({ movimientoId: z.uuid() });

export const esquemaFiltroDeLaBandeja = z.object({ estado: z.enum(['pendientes', 'decididos']).default('pendientes') });

/** Qué es la deuda y con qué documento original se crea su cargo; el número y las observaciones son opcionales. */
export const esquemaReconocerDeuda = z.object({
  proveedorId: z.uuid(),
  naturaleza: z.enum(NATURALEZAS_DE_DEUDA),
  tipo: z.enum(TIPOS_DE_DOCUMENTO).optional(),
  numero: z.string().max(200).nullish(),
  observaciones: z.string().max(300).nullish(),
});

/**
 * Descartar con su causa; cada causa lee solo lo suyo (`ya_pagada`: `medio` y el movimiento, o el módulo, el documento y la
 * fecha; `pagada_antes_del_corte`: proveedor y naturaleza; `prescrita`: la fecha). El motivo se valida en el caso de uso.
 */
export const esquemaDescartarDeuda = z.object({
  causa: z.enum(CAUSAS_DE_DESCARTE),
  motivo: z.string(),
  medio: z.enum(MEDIOS_DEL_PAGO_SUSTITUTO).nullish(),
  movimientoDePagoId: z.uuid().nullish(),
  moduloDelPago: z.string().max(100).nullish(),
  documentoDelPagoId: z.uuid().nullish(),
  proveedorId: z.uuid().nullish(),
  naturaleza: z.enum(NATURALEZAS_DE_DEUDA).nullish(),
  fecha: z.iso.date().nullish(),
});

export const esquemaDeshacerDecision = z.object({ motivo: z.string() });

export type ParamsDeChequeAnulado = z.infer<typeof esquemaParamsDeChequeAnulado>;
export type FiltroDeLaBandejaSolicitado = z.output<typeof esquemaFiltroDeLaBandeja>;
export type ReconocerDeudaSolicitado = z.infer<typeof esquemaReconocerDeuda>;
export type DescartarDeudaSolicitado = z.infer<typeof esquemaDescartarDeuda>;
export type DeshacerDecisionSolicitado = z.infer<typeof esquemaDeshacerDecision>;
