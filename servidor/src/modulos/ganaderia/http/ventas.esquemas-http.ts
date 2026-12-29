import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_CABEZAS } from '../dominio/movimiento-de-lote.js';
import { MODULOS_DE_DOCUMENTO_DE_VENTA } from '../dominio/tipos-de-salida.js';
import { forzarRetiro } from './leche.esquemas-http.js';
import { MAXIMO_DE_ANIMALES_POR_SOLICITUD } from './lotes.esquemas-http.js';

const moneda = z
  .string()
  .trim()
  .length(3, 'Escriba el código de la moneda.')
  .nullish()
  .transform((valor) => valor ?? null);

const esquemaLineaDeLote = z
  .object({
    loteId: z.uuid(),
    categoria: textoObligatorio(40),
    cabezas: z.number().int().min(1).max(MAXIMO_DE_CABEZAS),
  })
  .strict();

/** Forma de lo que llega al registrar una venta (hasta 1,000 animales); las reglas las revisa el dominio. */
export const esquemaVenta = z
  .object({
    claveDeCaptura: z
      .uuid()
      .nullish()
      .transform((valor) => valor ?? null),
    fecha: fechaObligatoria(),
    animalIds: z.array(z.uuid()).max(MAXIMO_DE_ANIMALES_POR_SOLICITUD).default([]),
    lineasDeLote: z.array(esquemaLineaDeLote).max(100).optional(),
    clienteId: idOpcional(),
    cliente: textoOpcional(150),
    pesoTotalKg: decimalOpcional(2),
    precioPorKg: decimalOpcional(4),
    precioTotal: decimalOpcional(2),
    moneda,
    guiaDeMovilizacion: textoOpcional(40),
    fechaDeLaGuia: fechaOpcional(),
    observaciones: textoOpcional(500),
    forzarRetiro,
  })
  .strict();

/** El documento se busca por el número de autorización FEL (Libro de ventas) o por número y fecha (Ventas y cobros). */
export const esquemaLigaDeVenta = z
  .object({
    modulo: opcionObligatoria(MODULOS_DE_DOCUMENTO_DE_VENTA),
    referencia: textoObligatorio(60),
    fecha: fechaOpcional(),
  })
  .strict();

export const esquemaDocumentosParaLigar = z.object({
  modulo: z.enum(MODULOS_DE_DOCUMENTO_DE_VENTA),
});

export const esquemaParamsVenta = z.object({ ventaId: z.uuid() });

export const esquemaFiltroDeVentas = z.object({
  localidadId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  sinDocumento: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
});

export type VentaSolicitada = z.infer<typeof esquemaVenta>;
export type LigaDeVentaSolicitada = z.infer<typeof esquemaLigaDeVenta>;
export type DocumentosParaLigarSolicitados = z.infer<typeof esquemaDocumentosParaLigar>;
export type ParamsVenta = z.infer<typeof esquemaParamsVenta>;
export type FiltroDeVentasSolicitado = z.infer<typeof esquemaFiltroDeVentas>;
