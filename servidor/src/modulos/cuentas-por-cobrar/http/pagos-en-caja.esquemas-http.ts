import { z } from 'zod';
import { NATURALEZAS_DE_ANTICIPO } from '../dominio/cobros/anticipos.js';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';

/** Hasta cuántos cargos abona un solo pago. */
const MAXIMO_DE_LINEAS = 100;

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const textoCorto = (maximo: number) => z.string().trim().min(1).max(maximo);

const esquemaAnticipo = z.object({
  naturaleza: z.enum(NATURALEZAS_DE_ANTICIPO),
  referenciaDeContrato: textoCorto(100).optional(),
  fechaPactadaDePrestacion: fechaObligatoria().optional(),
  autorizacionFel: z.uuid().optional(),
  serie: textoCorto(30).optional(),
  numero: textoCorto(30).optional(),
});

/** La referencia va también al movimiento de caja: hasta 60. */
export const esquemaRegistrarPago = z.object({
  turnoId: z.uuid(),
  clienteId: z.uuid(),
  medioId: z.uuid(),
  monto,
  referencia: textoCorto(60).optional(),
  bancoDelCheque: textoCorto(60).optional(),
  aplicaciones: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .max(MAXIMO_DE_LINEAS)
    .default([]),
  claseDelSaldoAFavor: z.enum(['cobro', 'pago_de_control']).optional(),
  anticipo: esquemaAnticipo.optional(),
  claveDeIdempotencia: z.uuid(),
});

export const esquemaAnularRecibo = z.object({
  motivo: z.string().trim().min(1).max(300),
  autorizacionId: z
    .uuid()
    .nullish()
    .transform((id) => id ?? null),
  turnoId: z
    .uuid()
    .nullish()
    .transform((id) => id ?? null),
  referencia: z
    .string()
    .trim()
    .max(60)
    .nullish()
    .transform((referencia) => referencia || null),
  autorizacionDeDevolucionId: z
    .uuid()
    .nullish()
    .transform((id) => id ?? null),
});

export const esquemaBuscarClientes = z.object({ buscar: z.string().trim().min(3).max(80) });
export const esquemaClienteDelPago = z.object({ clienteId: z.uuid() });
export const esquemaPagosDelTurno = z.object({ turnoId: z.uuid() });
export const esquemaCobroDelPago = z.object({ cobroId: z.uuid() });

export type RegistrarPagoSolicitado = z.output<typeof esquemaRegistrarPago>;
export type AnularReciboSolicitado = z.output<typeof esquemaAnularRecibo>;
export type BuscarClientesSolicitado = z.output<typeof esquemaBuscarClientes>;
export type ClienteDelPago = z.infer<typeof esquemaClienteDelPago>;
export type PagosDelTurnoSolicitados = z.infer<typeof esquemaPagosDelTurno>;
export type CobroDelPago = z.infer<typeof esquemaCobroDelPago>;
