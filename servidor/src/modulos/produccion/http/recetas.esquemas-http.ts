import { z } from 'zod';
import { MAXIMO_DE_PRODUCTOS } from '../dominio/productos.js';
import {
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const cantidad = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/, 'Escriba una cantidad con 4 decimales como máximo.');
/** Quien escribe un negativo no tiene un problema de decimales. */
const mensajeDeNumero = (escrito: unknown, forma: string) =>
  String(escrito).startsWith('-') ? 'Escriba un número de cero en adelante.' : `Escriba ${forma}.`;

const monto = z
  .string()
  .regex(/^\d{1,11}(\.\d{1,2})?$/, {
    error: ({ input }) => mensajeDeNumero(input, 'un monto con 2 decimales como máximo'),
  })
  .default('0');

const esquemaArticuloDeRenglon = z.object({
  articuloId: idObligatorio(),
  cantidad,
  unidadId: idObligatorio(),
  mermaPorcentaje: decimalOpcional(2).transform((valor) => valor ?? '0'),
  principal: z.boolean().default(false),
});

const esquemaRenglon = z.object({
  nombre: textoObligatorio(120),
  veces: z.number().int().min(1).max(20).default(1),
  seEligeAlVender: z.boolean().default(false),
  sePuedeQuitar: z.boolean().default(false),
  esBase: z.boolean().default(false),
  articulos: z.array(esquemaArticuloDeRenglon).min(1, 'Falta el ingrediente.').max(20),
});

const esquemaProducto = z.object({
  articuloId: idObligatorio(),
  unidadId: idObligatorio(),
  clase: z.enum(['principal', 'subproducto']),
  precioDeReferencia: cantidad.nullable().default(null),
  sinIva: z.boolean().default(false),
  usarSiemprePrecio: z.boolean().default(false),
  diasDeVida: z.number().int().min(1).max(32_000).nullable().default(null),
});

const esquemaVersion = z.object({
  rendimiento: cantidad,
  unidadId: idObligatorio(),
  manoDeObra: monto,
  gastosIndirectos: monto,
  diasDeVida: z.number().int().min(1).max(32_000).nullable().default(null),
  preparacion: textoOpcional(4000),
  rendimientoNormal: cantidad.nullable().default(null),
  renglones: z.array(esquemaRenglon).max(100),
  productos: z.array(esquemaProducto).max(MAXIMO_DE_PRODUCTOS).default([]),
});

/** Vacío con varios productos; con uno solo es obligatorio. */
const articuloDeLaReceta = z
  .union([z.uuid(), z.literal('')])
  .nullish()
  .transform((valor) => valor || null);

export const esquemaReceta = z
  .object({
    articuloId: articuloDeLaReceta,
    rinde: z.enum(['un_producto', 'varios']).default('un_producto'),
    nombre: textoObligatorio(120),
    seHace: z.enum(['por_lote', 'al_vender']),
    version: esquemaVersion,
  })
  .refine(({ rinde, articuloId }) => rinde === 'varios' || articuloId !== null, {
    path: ['articuloId'],
    message: 'Diga qué produce la receta.',
  });

export const esquemaPublicacion = z.object({ vigenteDesde: fechaObligatoria() });

export const esquemaFiltrosDeRecetas = z.object({
  articuloId: z.uuid().optional(),
  incluirInactivas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => valor === 'true'),
});

export const esquemaParamsReceta = z.object({ recetaId: z.uuid() });

export type RecetaSolicitada = z.infer<typeof esquemaReceta>;
export type PublicacionSolicitada = z.infer<typeof esquemaPublicacion>;
export type FiltrosDeRecetasSolicitados = z.infer<typeof esquemaFiltrosDeRecetas>;
export type ParamsReceta = z.infer<typeof esquemaParamsReceta>;
