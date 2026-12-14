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

const esquemaInsumo = z.object({
  articuloId: idObligatorio(),
  loteId: idOpcional(),
  cantidad: decimalObligatorio(4),
  unidadId: idOpcional(),
});

/** Forma de una aplicación: la bodega de la que salen los insumos y un renglón por insumo con su cantidad. */
export const esquemaAplicacion = z.object({
  cicloId: idObligatorio(),
  laborId: idOpcional(),
  parcelaId: idOpcional(),
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  rubroId: idOpcional(),
  aplicador: textoOpcional(120),
  responsableTecnico: textoOpcional(120),
  areaTratadaM2: decimalOpcional(2),
  observaciones: textoOpcional(300),
  renglones: z.array(esquemaInsumo).min(1, 'Escriba al menos un insumo.').max(50),
});

export const esquemaAnulacionDeAplicacion = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeAplicaciones = z.object({
  cicloId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  bodegaId: z.uuid().optional(),
  articuloId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  incluirAnuladas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => (valor === undefined ? undefined : valor === 'true')),
});

export const esquemaParamsAplicacion = z.object({ aplicacionId: z.uuid() });

export type AplicacionSolicitada = z.infer<typeof esquemaAplicacion>;
export type AnulacionDeAplicacionSolicitada = z.infer<typeof esquemaAnulacionDeAplicacion>;
export type FiltrosDeAplicacionesSolicitados = z.infer<typeof esquemaFiltrosDeAplicaciones>;
export type ParamsAplicacion = z.infer<typeof esquemaParamsAplicacion>;
