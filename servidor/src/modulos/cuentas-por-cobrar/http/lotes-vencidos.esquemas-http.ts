import { z } from 'zod';
import {
  decimalObligatorio,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { esquemaDeLinea } from './lineas.esquemas-http.js';
import { MOTIVOS_DE_VENCIDO } from '../dominio/lotes-vencidos.js';

/** Para qué sale un lote vencido: se elige de la lista, sin nada marcado; «otro» pide explicarlo. */
export const camposDelMotivoDeVencido = {
  motivoDeLoteVencido: z
    .enum(MOTIVOS_DE_VENCIDO)
    .nullish()
    .transform((motivo) => motivo ?? null),
  motivoDeLoteVencidoTexto: textoOpcional(200),
};

/** Lo que acompaña a una venta, una entrega o una descarga que saca un lote vencido. */
export const camposDeLoteVencido = { autorizacionDeLoteVencidoId: idOpcional(), ...camposDelMotivoDeVencido };

const MAXIMO_DE_LINEAS = 500;

/** Los lotes que se eligen al entregar un pedido. */
export const camposDeLotesDeEntrega = {
  lotes: z
    .array(z.object({ lineaId: idObligatorio(), loteId: idObligatorio(), cantidad: decimalObligatorio(4).optional() }))
    .max(MAXIMO_DE_LINEAS),
  lotesPorRegistrar: z.array(idObligatorio()).max(MAXIMO_DE_LINEAS).optional(),
};

export const esquemaDeVenta = z.object({
  tipo: z.literal('venta'),
  cajaId: idObligatorio(),
  claveDeIdempotencia: z.uuid(),
  clienteId: idOpcional(),
  fecha: fechaOpcional(),
  lineas: z.array(esquemaDeLinea).min(1).max(MAXIMO_DE_LINEAS),
  ...camposDelMotivoDeVencido,
});

export const esquemaDeEntrega = z.object({
  tipo: z.literal('entrega'),
  ventaId: idObligatorio(),
  ...camposDeLotesDeEntrega,
  ...camposDelMotivoDeVencido,
});

export const esquemaDeDescarga = z.object({
  tipo: z.literal('descarga'),
  lineaId: idObligatorio(),
  lotes: z.array(z.object({ loteId: idObligatorio(), cantidad: decimalObligatorio(4) })).max(MAXIMO_DE_LINEAS),
  ...camposDelMotivoDeVencido,
});

/** Lo que se quiere sacar con lotes vencidos; el servidor calcula de ahí la huella y el monto. */
export const esquemaSalidaConVencidos = z.discriminatedUnion('tipo', [
  esquemaDeVenta,
  esquemaDeEntrega,
  esquemaDeDescarga,
]);

export type SalidaConVencidosSolicitada = z.infer<typeof esquemaSalidaConVencidos>;
