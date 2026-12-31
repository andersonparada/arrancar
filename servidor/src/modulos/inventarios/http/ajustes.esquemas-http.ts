import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DE_AJUSTE, ESTADOS_DE_AJUSTE, MAXIMO_DE_LINEAS_DE_AJUSTE } from '../dominio/ajuste.js';

const linea = z.object({
  articuloId: idObligatorio(),
  loteId: idOpcional(),
  /** Con signo: negativa es un faltante y positiva es un sobrante. */
  cantidad: decimalObligatorio(4),
  unidadId: idOpcional(),
  causa: opcionObligatoria(CAUSAS_DE_AJUSTE),
  movimientoDeOrigenId: idOpcional(),
  soporteNumero: textoOpcional(60),
  soporteFecha: fechaOpcional().optional(),
  costoTotal: decimalOpcional(2),
  observacion: textoOpcional(300),
});

export const esquemaAjuste = z.object({
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  observaciones: textoOpcional(500),
  lineas: z.array(linea).min(1, 'Agregue al menos una línea.').max(MAXIMO_DE_LINEAS_DE_AJUSTE),
});

export const esquemaReferenciaDeCosto = z.object({ articuloId: z.uuid(), fecha: fechaObligatoria() });

export const esquemaMotivoDeAjuste = z.object({ motivo: textoObligatorio(300) });

/** El motivo solo lo pide aprobar la pérdida que uno mismo anotó: sin él, el cuerpo va vacío. */
export const esquemaAprobacionDeAjuste = z.object({ motivo: textoOpcional(300) }).nullish();

export const esquemaParamsAjuste = z.object({ ajusteId: z.uuid() });
export const esquemaParamsLineaDeAjuste = z.object({ ajusteId: z.uuid(), lineaId: z.uuid() });

export const esquemaFiltrosDeAjustes = z.object({
  estado: z.enum(ESTADOS_DE_AJUSTE).optional(),
  bodegaId: z.uuid().optional(),
  desde: fechaOpcional().optional(),
  hasta: fechaOpcional().optional(),
  factura: z.literal('pendiente').optional(),
});

export type AjusteSolicitado = z.infer<typeof esquemaAjuste>;
export type ReferenciaDeCostoSolicitada = z.infer<typeof esquemaReferenciaDeCosto>;
export type MotivoDeAjusteSolicitado = z.infer<typeof esquemaMotivoDeAjuste>;
export type AprobacionSolicitada = z.infer<typeof esquemaAprobacionDeAjuste>;
export type ParamsAjuste = z.infer<typeof esquemaParamsAjuste>;
export type ParamsLineaDeAjuste = z.infer<typeof esquemaParamsLineaDeAjuste>;
export type FiltrosDeAjustesSolicitados = z.infer<typeof esquemaFiltrosDeAjustes>;
