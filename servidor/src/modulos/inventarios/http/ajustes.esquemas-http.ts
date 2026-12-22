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
  costoTotal: decimalOpcional(2),
  observacion: textoOpcional(300),
});

export const esquemaAjuste = z.object({
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  observaciones: textoOpcional(500),
  lineas: z.array(linea).min(1, 'Agregue al menos una línea.').max(MAXIMO_DE_LINEAS_DE_AJUSTE),
});

/** Lo que quien aprueba cambia en una línea de un ajuste de conteo. */
export const esquemaCorreccionDeLinea = z.object({
  causa: opcionObligatoria(CAUSAS_DE_AJUSTE),
  soporteNumero: textoOpcional(60),
  costoTotal: decimalOpcional(2),
});

export const esquemaMotivoDeAjuste = z.object({ motivo: textoObligatorio(300) });

export const esquemaParamsAjuste = z.object({ ajusteId: z.uuid() });
export const esquemaParamsLineaDeAjuste = z.object({ ajusteId: z.uuid(), lineaId: z.uuid() });

export const esquemaFiltrosDeAjustes = z.object({
  estado: z.enum(ESTADOS_DE_AJUSTE).optional(),
  bodegaId: z.uuid().optional(),
  desde: fechaOpcional().optional(),
  hasta: fechaOpcional().optional(),
});

export type AjusteSolicitado = z.infer<typeof esquemaAjuste>;
export type CorreccionDeLineaSolicitada = z.infer<typeof esquemaCorreccionDeLinea>;
export type MotivoDeAjusteSolicitado = z.infer<typeof esquemaMotivoDeAjuste>;
export type ParamsAjuste = z.infer<typeof esquemaParamsAjuste>;
export type ParamsLineaDeAjuste = z.infer<typeof esquemaParamsLineaDeAjuste>;
export type FiltrosDeAjustesSolicitados = z.infer<typeof esquemaFiltrosDeAjustes>;

export const esquemaSoportePosterior = z.object({ soporteNumero: textoOpcional(60) });
export type SoportePosteriorSolicitado = z.infer<typeof esquemaSoportePosterior>;
