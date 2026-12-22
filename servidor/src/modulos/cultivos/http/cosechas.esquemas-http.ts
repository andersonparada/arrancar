import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { METODOS_DE_MEDICION } from '../dominio/datos-de-cosecha.js';

const esquemaProducto = z.object({
  articuloId: idObligatorio(),
  cantidad: decimalOpcional(4),
  calidad: textoOpcional(40),
  metodoDeMedicion: z.enum(METODOS_DE_MEDICION).default('bascula'),
  volumenM3: decimalOpcional(3),
  densidadTM3: decimalOpcional(3),
  mermaNormalPct: decimalOpcional(2),
  humedadPct: decimalOpcional(2),
  boletaDeBascula: textoOpcional(40),
});

/** Forma de una cosecha: la bodega en la que entra y un renglón por producto (o calidad) con lo medido. */
export const esquemaCosecha = z.object({
  cicloId: idObligatorio(),
  parcelaId: idOpcional(),
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  observaciones: textoOpcional(300),
  renglones: z.array(esquemaProducto).min(1, 'Escriba al menos un producto.').max(50),
});

export const esquemaAnulacionDeCosecha = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeCosechas = z.object({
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

export const esquemaParamsCosecha = z.object({ cosechaId: z.uuid() });

export type CosechaSolicitada = z.infer<typeof esquemaCosecha>;
export type AnulacionDeCosechaSolicitada = z.infer<typeof esquemaAnulacionDeCosecha>;
export type FiltrosDeCosechasSolicitados = z.infer<typeof esquemaFiltrosDeCosechas>;
export type ParamsCosecha = z.infer<typeof esquemaParamsCosecha>;
