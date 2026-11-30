import { z } from 'zod';
import { decimalOpcional, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Las cuentas comunes se concilian por mes (`anio` y `mes`); una tarjeta de crédito, por corte (`corteId`). */
export const esquemaInicioDeConciliacion = z.object({
  cuentaBancariaId: idObligatorio(),
  anio: z.number().int().min(2000).max(2100).optional(),
  mes: z.number().int().min(1).max(12).optional(),
  corteId: z.uuid().optional(),
});

/** `cuotaIds` solo en las tarjetas: la lista completa de cuotas marcadas; sin ella las cuotas no cambian. */
export const esquemaMarcas = z.object({ movimientoIds: z.array(z.uuid()), cuotaIds: z.array(z.uuid()).optional() });

/** El saldo final del estado de cuenta; sin valor o `null` lo borra. Puede ser negativo (sobregiro). */
export const esquemaSaldoDelEstadoDeCuenta = z.object({ saldoEstadoDeCuenta: decimalOpcional(2) });

export const esquemaMotivo = z.object({ motivo: z.string().trim().min(1).max(500) });

export const esquemaDesmarcadoEnConciliacion = z.object({
  motivo: z.string().trim().min(1).max(500),
  conceptoId: idObligatorio(),
});

export const esquemaParamsNotaDeConciliacion = z.object({ conciliacionId: z.uuid(), movimientoId: z.uuid() });
export const esquemaParamsConciliacion = z.object({ conciliacionId: z.uuid() });
export const esquemaParamsCuentaBancariaDeConciliaciones = z.object({ cuentaBancariaId: z.uuid() });

export type DesmarcadoEnConciliacionSolicitado = z.infer<typeof esquemaDesmarcadoEnConciliacion>;
export type ParamsNotaDeConciliacion = z.infer<typeof esquemaParamsNotaDeConciliacion>;
export type InicioDeConciliacionSolicitado = z.infer<typeof esquemaInicioDeConciliacion>;
export type MarcasSolicitadas = z.infer<typeof esquemaMarcas>;
export type SaldoDelEstadoDeCuentaSolicitado = z.infer<typeof esquemaSaldoDelEstadoDeCuenta>;
export type SolicitudConMotivo = z.infer<typeof esquemaMotivo>;
export type ParamsConciliacion = z.infer<typeof esquemaParamsConciliacion>;
export type ParamsCuentaBancariaDeConciliaciones = z.infer<typeof esquemaParamsCuentaBancariaDeConciliaciones>;
