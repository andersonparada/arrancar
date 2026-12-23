import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { TIPOS_DE_SALDO, type TipoDeSaldoInicial } from '../dominio/saldos-iniciales/saldo-inicial.js';

const MAXIMO_DE_LINEAS = 100;
const monto = z
  .string()
  .trim()
  .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const texto = z.string().trim().nullish();
const fecha = fechaObligatoria().nullish();

/** La misma solicitud sirve al formulario y al Excel; las reglas de montos y fechas son del dominio. */
export const esquemaSaldoInicial = z.object({
  clienteId: z.uuid({ error: 'Escoja el cliente.' }),
  tipo: z.enum(TIPOS_DE_SALDO as [TipoDeSaldoInicial, ...TipoDeSaldoInicial[]], { error: 'Escoja el tipo.' }),
  serie: texto,
  numero: texto,
  referencia: texto,
  fechaEmision: fechaObligatoria(),
  vencimiento: fecha,
  total: monto.nullish(),
  saldoPendiente: monto,
  contrasenaDelCliente: texto,
  fechaDeContrasena: fecha,
  fechaProbableDePago: fecha,
  claseDelSaldoAFavor: z.enum(['cobro', 'pago_de_control']).nullish(),
});

export const esquemaParamsDeSaldoInicial = z.object({ id: z.uuid() });
export const esquemaEliminarSaldoInicial = z.object({ motivo: z.string() });
export const esquemaFiltroDeSaldosIniciales = z.object({
  clienteId: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export const esquemaAplicarAApertura = z.object({
  clienteId: z.uuid(),
  aplicaciones: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .min(1)
    .max(MAXIMO_DE_LINEAS),
  motivo: z.string(),
  fecha: fechaObligatoria().optional(),
});

export type SaldoInicialSolicitado = z.output<typeof esquemaSaldoInicial>;
export type ParamsDeSaldoInicial = z.infer<typeof esquemaParamsDeSaldoInicial>;
export type EliminarSaldoInicialSolicitado = z.infer<typeof esquemaEliminarSaldoInicial>;
export type FiltroDeSaldosInicialesSolicitado = z.output<typeof esquemaFiltroDeSaldosIniciales>;
export type AplicarAAperturaSolicitado = z.output<typeof esquemaAplicarAApertura>;
