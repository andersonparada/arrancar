import { z } from 'zod';
import {
  decimalOpcional,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_LINEAS } from '../dominio/linea-de-orden.js';
import { LARGO_DEL_MOTIVO } from '../dominio/reglas-de-la-orden.js';

const parte = z.object({
  ordenId: idObligatorio(),
  lineaDeOrdenId: idObligatorio(),
  lineaDeDocumentoId: idObligatorio(),
  cantidad: decimalOpcional(4).transform((valor) => valor ?? '0'),
  total: decimalOpcional(2),
  repone: z.boolean().nullish().default(null),
});

export const esquemaLigaDeFactura = z.object({
  /** La pantalla genera la clave al abrirse: con mala señal el reintento no duplica. */
  claveDeIdempotencia: z.uuid(),
  motivoDeLaDiferencia: textoOpcional(LARGO_DEL_MOTIVO),
  partes: z.array(parte).min(1, 'Elija al menos una cosa de la factura.').max(MAXIMO_DE_LINEAS),
});

export const esquemaEnBodega = z.object({
  claveDeIdempotencia: z.uuid(),
  motivoDeLaDiferencia: textoOpcional(LARGO_DEL_MOTIVO),
});

export const esquemaAceptar = z.object({ ordenId: idObligatorio(), motivo: textoObligatorio(LARGO_DEL_MOTIVO) });

export const esquemaDesligar = z.object({ motivo: textoObligatorio(LARGO_DEL_MOTIVO) });

export const esquemaDeLaOrden = z.object({ ordenId: z.uuid().toLowerCase() });
export const esquemaDelDocumento = z.object({ documentoId: z.uuid().toLowerCase() });
export const esquemaDeLaLiga = z.object({ ligaId: z.uuid().toLowerCase() });
export const esquemaDeLasPorLigar = z.object({ ordenId: z.uuid().toLowerCase() });

export type LigaDeFacturaSolicitada = z.infer<typeof esquemaLigaDeFactura>;
export type EnBodegaSolicitado = z.infer<typeof esquemaEnBodega>;
export type AceptarSolicitado = z.infer<typeof esquemaAceptar>;
export type DesligarSolicitado = z.infer<typeof esquemaDesligar>;
export type ParamsDeLaOrden = z.infer<typeof esquemaDeLaOrden>;
export type ParamsDelDocumento = z.infer<typeof esquemaDelDocumento>;
export type ParamsDeLaLiga = z.infer<typeof esquemaDeLaLiga>;
