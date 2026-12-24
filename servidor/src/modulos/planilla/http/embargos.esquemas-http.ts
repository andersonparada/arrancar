import { z } from 'zod';
import { fechaOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import {
  DESTINOS_DE_LO_RETENIDO,
  ESTADOS_DE_AUTORIZACION,
  FIRMEZAS,
  TIPOS_DE_RESOLUCION,
} from '../dominio/embargos/datos-de-autorizacion.js';

const fecha = () => z.iso.date('Escriba la fecha como AAAA-MM-DD.');
const monto = () => z.string().trim().min(1, 'Campo obligatorio.').max(15);

export const esquemaResolucion = z.object({
  tipo: z.enum(TIPOS_DE_RESOLUCION),
  numero: z.string().trim().min(1).max(60).nullable().default(null),
  fecha: fecha(),
  recibidaEl: fecha(),
  recibidaPor: z.string().trim().min(3, 'Escriba el nombre y el puesto.').max(150),
  dejaDeRetenerDesde: fechaOpcional(),
  destinoDeLoRetenido: z.enum(DESTINOS_DE_LO_RETENIDO).nullable().default(null),
  firmeza: z.enum(FIRMEZAS).nullable().default(null),
  montoAlcanzado: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba un monto válido.')
    .nullable()
    .default(null),
  notas: z.string().trim().max(300).nullable().default(null),
  otrasOrdenes: z
    .array(z.object({ descuentoId: z.uuid(), favorecida: z.boolean() }))
    .max(20)
    .default([]),
});

export const esquemaDevolucion = z.object({ resolucionId: z.uuid(), monto: monto(), motivo: textoObligatorio(300) });
export const esquemaDecision = z.object({
  decision: z.enum(['autorizar', 'rechazar']),
  motivo: z.string().trim().max(300).optional(),
});
export const esquemaMotivoDeAnulacion = z.object({ motivo: textoObligatorio(300) });
export const esquemaFiltroDeAutorizaciones = z.object({ estado: z.enum(ESTADOS_DE_AUTORIZACION).optional() });

export const esquemaParamsDeOrden = z.object({ descuentoId: z.uuid() });
export const esquemaParamsDeResolucion = z.object({ resolucionId: z.uuid() });
export const esquemaParamsDeAutorizacion = z.object({ autorizacionId: z.uuid() });

export type ResolucionSolicitada = z.infer<typeof esquemaResolucion>;
export type DevolucionSolicitada = z.infer<typeof esquemaDevolucion>;
export type DecisionSolicitada = z.infer<typeof esquemaDecision>;
export type MotivoSolicitado = z.infer<typeof esquemaMotivoDeAnulacion>;
export type FiltroDeAutorizaciones = z.infer<typeof esquemaFiltroDeAutorizaciones>;
export type ParamsDeOrden = z.infer<typeof esquemaParamsDeOrden>;
export type ParamsDeResolucion = z.infer<typeof esquemaParamsDeResolucion>;
export type ParamsDeAutorizacion = z.infer<typeof esquemaParamsDeAutorizacion>;
