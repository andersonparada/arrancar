import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { MEDIOS_DE_DEVOLUCION } from '../dominio/medios-de-devolucion.js';

/** Hasta cuántos cargos u orígenes lleva una sola operación. */
const MAXIMO_DE_LINEAS = 100;

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const textoCorto = (maximo: number) => z.string().trim().min(1).max(maximo);
const motivo = textoCorto(300);

export const esquemaParamsDeId = z.object({ id: z.uuid() });
export const esquemaParamsDeCliente = z.object({ clienteId: z.uuid() });
export const esquemaParamsDeDocumentoAjustado = z.object({ documentoId: z.uuid() });
export const esquemaMotivo = z.object({ motivo });

export const esquemaAplicarSaldo = z.object({
  fecha: fechaObligatoria().optional(),
  aplicaciones: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .min(1)
    .max(MAXIMO_DE_LINEAS),
});

export const esquemaCruzarSaldo = z.object({
  cargoId: z.uuid(),
  monto,
  motivo,
  fecha: fechaObligatoria().optional(),
});

export const esquemaAnularCobro = z.object({ motivo, autorizacionId: z.uuid().optional() });

export const esquemaRegistrarAjuste = z.object({
  documentoId: z.uuid(),
  monto,
  motivo,
  fecha: fechaObligatoria().optional(),
});

export const esquemaRegistrarDevolucion = z.object({
  clienteId: z.uuid(),
  fecha: fechaObligatoria().optional(),
  motivo,
  origenes: z
    .array(z.object({ cobroId: z.uuid().optional(), abonoId: z.uuid().optional(), monto }))
    .min(1)
    .max(MAXIMO_DE_LINEAS),
  medio: z.enum(MEDIOS_DE_DEVOLUCION).optional(),
  cuentaBancariaId: z.uuid().optional(),
  chequeraId: z.uuid().optional(),
  beneficiario: textoCorto(150).optional(),
  referencia: textoCorto(100).optional(),
  recibidoPor: textoCorto(150).optional(),
  entregadoPor: textoCorto(150).optional(),
  noNegociable: z.boolean().optional(),
  autorizacionId: z.uuid().optional(),
});

export const esquemaListarDevoluciones = z.object({
  clienteId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export type ParamsDeId = z.infer<typeof esquemaParamsDeId>;
export type ParamsDeCliente = z.infer<typeof esquemaParamsDeCliente>;
export type ParamsDeDocumentoAjustado = z.infer<typeof esquemaParamsDeDocumentoAjustado>;
export type MotivoSolicitado = z.output<typeof esquemaMotivo>;
export type AplicarSaldoSolicitado = z.output<typeof esquemaAplicarSaldo>;
export type CruzarSaldoSolicitado = z.output<typeof esquemaCruzarSaldo>;
export type AnularCobroSolicitado = z.output<typeof esquemaAnularCobro>;
export type RegistrarAjusteSolicitado = z.output<typeof esquemaRegistrarAjuste>;
export type RegistrarDevolucionSolicitada = z.output<typeof esquemaRegistrarDevolucion>;
export type ListarDevolucionesSolicitado = z.output<typeof esquemaListarDevoluciones>;

export const esquemaHojaArchivada = z.object({ archivada: z.boolean() });
export type HojaArchivadaSolicitada = z.infer<typeof esquemaHojaArchivada>;
