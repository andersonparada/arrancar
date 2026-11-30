import { z } from 'zod';
import {
  decimalObligatorio,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_DE_CONTEO } from '../dominio/conteo.js';

export const esquemaConteo = z.object({
  bodegaId: idObligatorio(),
  categoriaId: idOpcional(),
  /** Por omisión, hoy. */
  fecha: fechaOpcional(),
  participantes: textoOpcional(500),
  observaciones: textoOpcional(500),
});

/** Se cuenta por el id del artículo o por su código (el del artículo o el de barras), uno de los dos. */
export const esquemaConteoDeArticulo = z
  .object({
    articuloId: idOpcional(),
    codigo: textoOpcional(60),
    loteId: idOpcional(),
    unidadId: idOpcional(),
    contado: decimalObligatorio(4),
    observacion: textoOpcional(300),
  })
  .refine((datos) => (datos.articuloId === null) !== (datos.codigo === null), {
    message: 'Indique el artículo o su código, pero no los dos.',
    path: ['codigo'],
  });

export const esquemaCierreDeConteo = z.object({
  confirmarNoContados: z.boolean().default(false),
  participantes: textoOpcional(500),
});

export const esquemaMotivoDeConteo = z.object({ motivo: textoObligatorio(300) });

export const esquemaParamsConteo = z.object({ conteoId: z.uuid() });

export const esquemaFiltrosDeConteos = z.object({
  estado: z.enum(ESTADOS_DE_CONTEO).optional(),
  bodegaId: z.uuid().optional(),
  desde: fechaOpcional().optional(),
  hasta: fechaOpcional().optional(),
});

export type ConteoSolicitado = z.infer<typeof esquemaConteo>;
export type ConteoDeArticuloSolicitado = z.infer<typeof esquemaConteoDeArticulo>;
export type CierreDeConteoSolicitado = z.infer<typeof esquemaCierreDeConteo>;
export type MotivoDeConteoSolicitado = z.infer<typeof esquemaMotivoDeConteo>;
export type ParamsConteo = z.infer<typeof esquemaParamsConteo>;
export type FiltrosDeConteosSolicitados = z.infer<typeof esquemaFiltrosDeConteos>;
