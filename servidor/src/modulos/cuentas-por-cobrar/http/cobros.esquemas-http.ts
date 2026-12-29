import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { NATURALEZAS_DE_ANTICIPO } from '../dominio/cobros/anticipos.js';
import { FORMAS_QUE_SE_REGISTRAN, MEDIOS_DE_COBRO } from '../dominio/cobros/medios-del-cobro.js';

/** Hasta cuántos cargos y retenciones lleva un solo cobro. */
const MAXIMO_DE_LINEAS = 100;

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');
const textoCorto = (maximo: number) => z.string().trim().min(1).max(maximo);

export const esquemaParamsDeCobro = z.object({ id: z.uuid() });

/** Las reglas de retención que un cliente le practica a la empresa (`ReglaDeRetencionRecibida`). */
const REGLAS_DE_RETENCION = [
  'iva_exportador_agropecuario',
  'iva_exportador',
  'iva_contribuyente_especial',
  'iva_otro_agente',
  'iva_sector_publico',
  'iva_pequeno_contribuyente',
  'isr_opcional_simplificado',
  'iva_factura_especial',
  'isr_factura_especial',
  'iva_tarjeta',
] as const;

const esquemaRetencionNueva = z.object({
  cargoId: z.uuid(),
  regla: z.enum(REGLAS_DE_RETENCION),
  base: monto,
  monto,
  motivo: textoCorto(300).optional(),
});

/** El anticipo (§24.10-F): naturaleza, contrato, fecha pactada y el recibo de anticipo por autorización, serie y número. */
export const esquemaAnticipo = z.object({
  naturaleza: z.enum(NATURALEZAS_DE_ANTICIPO),
  referenciaDeContrato: textoCorto(100).optional(),
  fechaPactadaDePrestacion: fechaObligatoria().optional(),
  autorizacionFel: z.guid().optional(),
  serie: textoCorto(30).optional(),
  numero: textoCorto(30).optional(),
});

/** Lo que se envía para registrar un cobro; cada forma pide lo suyo y el servidor revisa el resto. */
export const esquemaRegistrarCobro = z.object({
  clienteId: z.uuid(),
  forma: z.enum(FORMAS_QUE_SE_REGISTRAN),
  medio: z.enum(MEDIOS_DE_COBRO).optional(),
  fecha: fechaObligatoria().optional(),
  monto: monto.optional(),
  cuentaBancariaId: z.uuid().optional(),
  movimientoId: z.uuid().optional(),
  referencia: textoCorto(100).optional(),
  bancoDelCheque: textoCorto(60).optional(),
  aplicaciones: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .max(MAXIMO_DE_LINEAS)
    .default([]),
  retenciones: z
    .array(z.object({ retencionId: z.uuid(), cargoId: z.uuid().optional() }))
    .max(MAXIMO_DE_LINEAS)
    .default([]),
  retencionesNuevas: z.array(esquemaRetencionNueva).max(MAXIMO_DE_LINEAS).default([]),
  anticipo: esquemaAnticipo.optional(),
  claseDelSaldoAFavor: z.enum(['cobro', 'pago_de_control']).optional(),
  diferenciasMenores: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .max(MAXIMO_DE_LINEAS)
    .default([]),
  autorizacionId: z.uuid().optional(),
  /** La genera la pantalla al abrir y no cambia al reintentar: con ella un reintento no crea otro recibo. */
  claveDeIdempotencia: z.uuid().optional(),
});

/** El cobro directo que otra persona va a autorizar: los mismos datos que se van a registrar. */
export const esquemaCobroDirectoPorAutorizar = z.object({
  clienteId: z.uuid(),
  monto,
  medio: z.enum(MEDIOS_DE_COBRO),
  fecha: fechaObligatoria().optional(),
  referencia: textoCorto(100).optional(),
  bancoDelCheque: textoCorto(60).optional(),
  documentos: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .max(MAXIMO_DE_LINEAS)
    .default([]),
});

/** El rechazo del cheque: el motivo, la fecha del banco y, si no entró por Bancos, dónde lo debitaron. */
export const esquemaRechazarCheque = z.object({
  motivo: textoCorto(300),
  fecha: fechaObligatoria().optional(),
  cuentaBancariaId: z.uuid().optional(),
  sinDebitoEnElBanco: z.boolean().optional(),
  yaSalioDeLaCaja: z.boolean().optional(),
});

export const esquemaQuitarRetencion = z.object({ motivo: textoCorto(300) });

export const esquemaParamsDeRetencionAplicada = z.object({ retencionAplicadaId: z.uuid() });

export const esquemaListarCobros = z.object({
  clienteId: z.uuid().optional(),
  forma: z.enum([...FORMAS_QUE_SE_REGISTRAN, 'caja', 'saldo_inicial', 'cuenta_de_apertura', 'compensacion']).optional(),
  medio: z.enum(MEDIOS_DE_COBRO).optional(),
  estado: z.enum(['vigente', 'anulado', 'rechazado']).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export const esquemaRangoDelReporte = z.object({ desde: fechaObligatoria(), hasta: fechaObligatoria() });

export type ParamsDeCobro = z.infer<typeof esquemaParamsDeCobro>;
export type RegistrarCobroSolicitado = z.output<typeof esquemaRegistrarCobro>;
export type RechazarChequeSolicitado = z.output<typeof esquemaRechazarCheque>;
export type QuitarRetencionSolicitado = z.output<typeof esquemaQuitarRetencion>;
export type ParamsDeRetencionAplicada = z.output<typeof esquemaParamsDeRetencionAplicada>;
export type ListarCobrosSolicitado = z.output<typeof esquemaListarCobros>;
export type RangoDelReporteSolicitado = z.output<typeof esquemaRangoDelReporte>;

export const esquemaDelClienteDeRetenciones = z.object({ clienteId: z.uuid() });
