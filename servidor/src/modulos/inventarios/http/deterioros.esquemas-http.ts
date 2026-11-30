import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  opcionOpcional,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CLASES_DE_DETERIORO, ESTADOS_DE_DETERIORO } from '../dominio/deterioro.js';

export const esquemaDeterioro = z.object({
  articuloId: z.uuid('Elija un artículo.'),
  fecha: fechaObligatoria(),
  cantidadEvaluada: decimalObligatorio(4),
  valorNetoRealizableUnitario: decimalObligatorio(6),
  /** Sin monto, se registra lo que propone el cálculo. */
  monto: decimalOpcional(2),
  clase: opcionOpcional(CLASES_DE_DETERIORO),
  motivo: textoObligatorio(500),
});

export const esquemaAnulacionDeDeterioro = z.object({ motivo: textoObligatorio(300) });

export const esquemaParamsDeterioro = z.object({ deterioroId: z.uuid() });

export const esquemaFiltrosDeDeterioros = z.object({
  articuloId: z.uuid().optional(),
  estado: z.enum(ESTADOS_DE_DETERIORO).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type DeterioroSolicitado = z.infer<typeof esquemaDeterioro>;
export type AnulacionDeDeterioroSolicitada = z.infer<typeof esquemaAnulacionDeDeterioro>;
export type ParamsDeterioro = z.infer<typeof esquemaParamsDeterioro>;
export type FiltrosDeDeteriorosSolicitados = z.infer<typeof esquemaFiltrosDeDeterioros>;
