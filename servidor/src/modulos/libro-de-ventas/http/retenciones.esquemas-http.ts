import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ELECCIONES_DE_MES } from '../dominio/retenciones/plan-de-la-constancia.js';
import { REGLAS_INFORMABLES } from '../dominio/retenciones/reglas-de-retencion.js';

const MAXIMO_DE_RETENCIONES_POR_CONSTANCIA = 200;

const impuesto = z.enum(['iva', 'isr']);

/** Una retención que el cliente practicó: sobre un documento, o sobre un saldo inicial con su cliente, referencia y fecha. */
export const esquemaRetencionInformada = z.object({
  documentoId: idOpcional(),
  clienteId: idOpcional(),
  referenciaDeSaldoInicial: textoOpcional(60),
  fecha: z.iso
    .date()
    .nullish()
    .transform((valor) => valor ?? null),
  regla: z.enum(REGLAS_INFORMABLES),
  base: decimalObligatorio(2),
  monto: decimalObligatorio(2),
  porcentaje: decimalOpcional(2),
  motivo: textoOpcional(300),
});

export const esquemaParamsDeRetencion = z.object({ retencionId: z.uuid() });
export const esquemaParamsDeConstancia = z.object({ constanciaId: z.uuid() });

export const esquemaAjusteDeRetencion = z.object({
  monto: decimalObligatorio(2),
  motivo: textoObligatorio(300),
});

export const esquemaBajaDeRetencion = z.object({ motivo: textoObligatorio(300) });

export const esquemaCambioDePeriodo = z.object({
  /** Cualquier fecha del mes al que se pasa. */
  periodo: fechaObligatoria(),
  motivo: textoObligatorio(300),
});

/** Filtros de la lista; `periodo` es cualquier fecha del mes de aplicación; `estado` es `vigente` por omisión. */
export const esquemaFiltroDeRetenciones = z.object({
  documentoId: z.uuid().optional(),
  clienteId: z.uuid().optional(),
  periodo: z.iso.date().optional(),
  constancia: z.enum(['con', 'sin']).optional(),
  estado: z.enum(['vigente', 'anulada', 'todos']).default('vigente'),
});

export const esquemaFiltroDeConstancias = z.object({
  clienteId: z.uuid().optional(),
  impuesto: impuesto.optional(),
  estado: z.enum(['vigente', 'anulada', 'todos']).default('vigente'),
});

/** La constancia y las retenciones que ampara; un mes distinto del de la regla pide su motivo (el dominio lo exige). */
export const esquemaConstancia = z.object({
  clienteId: idObligatorio(),
  impuesto,
  numero: textoObligatorio(40),
  fecha: fechaObligatoria(),
  total: decimalObligatorio(2),
  retencionIds: z.array(z.uuid()).min(1).max(MAXIMO_DE_RETENCIONES_POR_CONSTANCIA),
  mesElegido: z.enum(ELECCIONES_DE_MES).nullish(),
  periodoDeAplicacion: z.iso.date().nullish(),
  motivoDelPeriodo: textoOpcional(300),
});

export const esquemaAnulacionDeConstancia = z.object({ motivo: textoObligatorio(300) });

export type RetencionInformadaSolicitada = z.output<typeof esquemaRetencionInformada>;
export type ParamsDeRetencion = z.infer<typeof esquemaParamsDeRetencion>;
export type ParamsDeConstancia = z.infer<typeof esquemaParamsDeConstancia>;
export type AjusteDeRetencionSolicitado = z.output<typeof esquemaAjusteDeRetencion>;
export type BajaDeRetencionSolicitada = z.output<typeof esquemaBajaDeRetencion>;
export type CambioDePeriodoSolicitado = z.output<typeof esquemaCambioDePeriodo>;
export type FiltroDeRetencionesSolicitado = z.output<typeof esquemaFiltroDeRetenciones>;
export type FiltroDeConstanciasSolicitado = z.output<typeof esquemaFiltroDeConstancias>;
export type ConstanciaSolicitada = z.output<typeof esquemaConstancia>;
export type AnulacionDeConstanciaSolicitada = z.output<typeof esquemaAnulacionDeConstancia>;
