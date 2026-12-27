import { z } from 'zod';
import { fechaOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Un abono en efectivo o, con Bancos, por depósito: el dominio revisa el monto, quién recibió, la cuenta y el motivo. */
export const esquemaAbono = z.object({
  monto: z.string().trim().min(1, 'Campo obligatorio.').max(15),
  fecha: fechaOpcional(),
  recibidoPor: z.string().trim().max(150).optional(),
  cuentaBancariaId: z.uuid().optional(),
  referencia: z.string().trim().max(100).optional(),
  motivo: textoObligatorio(300),
});

export const esquemaAnulacionDeAbono = z.object({ motivo: textoObligatorio(300) });

export const esquemaParamsDeAbonos = z.object({ descuentoId: z.uuid() });
export const esquemaParamsDeAbono = z.object({ descuentoId: z.uuid(), abonoId: z.uuid() });

export type AbonoSolicitado = z.infer<typeof esquemaAbono>;
export type AnulacionDeAbonoSolicitada = z.infer<typeof esquemaAnulacionDeAbono>;
export type ParamsDeAbonos = z.infer<typeof esquemaParamsDeAbonos>;
export type ParamsDeAbono = z.infer<typeof esquemaParamsDeAbono>;

export const esquemaReintegro = z.object({
  monto: z.string().trim().min(1, 'Campo obligatorio.').max(15),
  fecha: fechaOpcional(),
  motivo: textoObligatorio(300),
  forma: z.enum(['transferencia', 'cheque', 'por_banco', 'efectivo']).optional(),
  recibidoPor: z.string().trim().max(150).nullable().optional(),
  conLaPlanilla: z.boolean().optional(),
  cuentaBancariaId: z.uuid().optional(),
  chequeraId: z.uuid().optional(),
  chequeId: z.uuid().optional(),
  referencia: z.string().trim().max(100).optional(),
});

export const esquemaParamsDeReintegro = z.object({ descuentoId: z.uuid(), reintegroId: z.uuid() });

export type ReintegroSolicitado = z.infer<typeof esquemaReintegro>;
export type ParamsDeReintegro = z.infer<typeof esquemaParamsDeReintegro>;

export const esquemaPagoDeReintegro = z.object({
  forma: z.enum(['transferencia', 'cheque']),
  fecha: fechaOpcional(),
  cuentaBancariaId: z.uuid().optional(),
  chequeraId: z.uuid().optional(),
  chequeId: z.uuid().optional(),
  referencia: z.string().trim().max(100).optional(),
});

export type PagoDeReintegroSolicitado = z.infer<typeof esquemaPagoDeReintegro>;
