import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_RECIBOS_POR_DEPOSITO } from '../dominio/cobros/deposito-de-efectivo.js';

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const textoCorto = (maximo: number) => z.string().trim().min(1).max(maximo);

export const esquemaParamsDeDeposito = z.object({ id: z.uuid() });
export type ParamsDeDeposito = z.infer<typeof esquemaParamsDeDeposito>;

export const esquemaListarDepositos = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListarDepositosSolicitado = z.infer<typeof esquemaListarDepositos>;

/** Depositar el efectivo cobrado directo: los recibos, la cuenta y lo que de verdad se depositó. */
export const esquemaDepositarEfectivo = z.object({
  cuentaBancariaId: z.uuid(),
  fecha: fechaObligatoria().optional(),
  cobroIds: z.array(z.uuid()).max(MAXIMO_DE_RECIBOS_POR_DEPOSITO).default([]),
  montoSinRecibo: z
    .string()
    .regex(/^-?\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.')
    .optional(),
  motivoDeExceso: textoCorto(300).optional(),
  montoDepositado: monto,
  motivoDeDiferencia: textoCorto(300).optional(),
  referencia: textoCorto(100).optional(),
});
export type DepositarEfectivoSolicitado = z.infer<typeof esquemaDepositarEfectivo>;

/** Corregir un depósito: lo mismo que depositar, más el motivo y la autorización si cambia la fecha o el total. */
export const esquemaCorregirDeposito = esquemaDepositarEfectivo.extend({
  motivoDeCorreccion: textoCorto(300),
  autorizacionId: z.uuid().optional(),
});
export type CorregirDepositoSolicitado = z.infer<typeof esquemaCorregirDeposito>;

export const esquemaTopeDelDeposito = z.object({ fecha: fechaObligatoria().optional() });
export type TopeDelDepositoSolicitado = z.infer<typeof esquemaTopeDelDeposito>;

export const esquemaAnularDeposito = z.object({ motivo: textoCorto(300) });
export type AnularDepositoSolicitado = z.infer<typeof esquemaAnularDeposito>;
