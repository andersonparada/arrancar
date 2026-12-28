import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_CABEZAS } from '../dominio/movimiento-de-lote.js';
import { esquemaAltaDeAnimal } from './animales.esquemas-http.js';
import { MAXIMO_DE_ANIMALES_POR_SOLICITUD } from './lotes.esquemas-http.js';

/** Un animal que entra por la compra: lo de un alta, menos lo que pone la compra (origen, fecha, finca y propiedad). */
const esquemaAnimalComprado = esquemaAltaDeAnimal
  .omit({
    origen: true,
    fechaDeAlta: true,
    localidadId: true,
    propiedad: true,
    propietarioId: true,
    propietario: true,
    porcentajePropio: true,
  })
  .strict();

const esquemaLineaDelLibro = z
  .object({ lineaDeDocumentoId: idObligatorio(), documentoDeCompraId: idObligatorio() })
  .strict();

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
    pesoTotalKg: decimalOpcional(2),
  })
  .strict();

/** Forma de lo que llega al registrar una compra (hasta 1,000 animales); las reglas las revisa el dominio. */
export const esquemaCompra = z
  .object({
    claveDeCaptura: z
      .uuid()
      .nullish()
      .transform((valor) => valor ?? null),
    fecha: fechaObligatoria(),
    localidadId: idObligatorio(),
    proveedorId: idOpcional(),
    proveedor: textoOpcional(150),
    pesoTotalKg: decimalOpcional(2),
    precioTotal: decimalOpcional(2),
    moneda,
    precioIncluyeIva: z
      .boolean()
      .nullish()
      .transform((valor) => valor ?? null),
    guiaDeMovilizacion: textoOpcional(40),
    fechaDeLaGuia: fechaOpcional(),
    observaciones: textoOpcional(500),
    animales: z.array(esquemaAnimalComprado).max(MAXIMO_DE_ANIMALES_POR_SOLICITUD).default([]),
    lineasDeLote: z.array(esquemaLineaDeLote).max(100).optional(),
    lineasDelLibro: z.array(esquemaLineaDelLibro).max(50).default([]),
  })
  .strict();

export const esquemaLineasDeCompra = z.object({ lineas: z.array(esquemaLineaDelLibro).min(1).max(50) }).strict();

export const esquemaAnulacion = z.object({ motivo: textoObligatorio(300) }).strict();

export const esquemaParamsCompra = z.object({ compraId: z.uuid() });
export const esquemaParamsLineaDeCompra = z.object({ compraId: z.uuid(), lineaId: z.uuid() });

export const esquemaFiltroDeCompras = z.object({
  localidadId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  sinFactura: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
});

export const esquemaFiltroDeLineasDelLibro = z.object({
  terceroId: z.uuid().optional(),
  texto: z.string().trim().max(100).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type CompraSolicitada = z.infer<typeof esquemaCompra>;
export type LineasDeCompraSolicitadas = z.infer<typeof esquemaLineasDeCompra>;
export type AnulacionSolicitada = z.infer<typeof esquemaAnulacion>;
export type ParamsCompra = z.infer<typeof esquemaParamsCompra>;
export type ParamsLineaDeCompra = z.infer<typeof esquemaParamsLineaDeCompra>;
export type FiltroDeComprasSolicitado = z.infer<typeof esquemaFiltroDeCompras>;
export type FiltroDeLineasDelLibroSolicitado = z.infer<typeof esquemaFiltroDeLineasDelLibro>;
