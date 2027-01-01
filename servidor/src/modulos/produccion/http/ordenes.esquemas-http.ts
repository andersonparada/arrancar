import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_CONSUMOS } from '../dominio/orden.js';
import { MAXIMO_DE_PRODUCTOS } from '../dominio/productos.js';

const cantidad = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/, 'Escriba una cantidad con 4 decimales como máximo.');
/** Quien escribe un negativo no tiene un problema de decimales. */
const mensajeDeNumero = (escrito: unknown, forma: string) =>
  String(escrito).startsWith('-') ? 'Escriba un número de cero en adelante.' : `Escriba ${forma}.`;

const monto = z
  .string()
  .regex(/^\d{1,11}(\.\d{1,2})?$/, {
    error: ({ input }) => mensajeDeNumero(input, 'un monto con 2 decimales como máximo'),
  })
  .nullable()
  .default(null);
const causa = z
  .enum(['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto', 'sin_causa_exceptuada'])
  .nullable()
  .default(null);
const idOpcional = z.uuid().nullable().default(null);

const esquemaConsumo = z.object({
  renglonId: idOpcional,
  articuloId: idObligatorio(),
  loteId: idOpcional,
  unidadId: idOpcional,
  usada: cantidad.default('0'),
  perdida: cantidad.default('0'),
  causa,
  diferenciaConfirmada: z.boolean().default(false),
  nota: textoOpcional(300),
});

const esquemaProducto = z.object({
  articuloId: idObligatorio(),
  unidadId: idOpcional,
  clase: z.enum(['principal', 'subproducto']).nullable().default(null),
  cantidadBuena: cantidad.default('0'),
  cantidadDanada: cantidad.default('0'),
  causaDelDanado: causa,
  venceEl: fechaOpcional(),
});

export const esquemaOrden = z.object({
  claveDeCaptura: z.uuid(),
  recetaId: idObligatorio(),
  fecha: fechaObligatoria(),
  bodegaDeInsumosId: idObligatorio(),
  bodegaDeProductoId: idObligatorio(),
  cantidadPreparada: cantidad.nullable().default(null),
  cantidadProducida: cantidad.nullable().default(null),
  cantidadDanada: cantidad.default('0'),
  causaDelDanado: causa,
  manoDeObra: monto,
  gastosIndirectos: monto,
  codigoDeLote: textoOpcional(40),
  venceEl: fechaOpcional(),
  diferenciaConfirmada: z.boolean().default(false),
  notaDeDiferencia: textoOpcional(300),
  consumos: z.array(esquemaConsumo).max(MAXIMO_DE_CONSUMOS),
  productos: z.array(esquemaProducto).max(MAXIMO_DE_PRODUCTOS).default([]),
});

export const esquemaPropuestaDeLote = z.object({
  recetaId: z.uuid(),
  fecha: fechaObligatoria(),
  /** Sin ella se propone para lo que alcanza la receta. */
  preparada: cantidad.optional(),
  /** Para decir cuánto hay de la materia prima. */
  bodegaDeInsumosId: z.uuid().optional(),
});

export const esquemaAnulacionDeOrden = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeOrdenes = z.object({
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  estado: z.enum(['terminada', 'anulada']).optional(),
});

export const esquemaParamsOrden = z.object({ ordenId: z.uuid() });

export type OrdenSolicitada = z.infer<typeof esquemaOrden>;
export type AnulacionDeOrdenSolicitada = z.infer<typeof esquemaAnulacionDeOrden>;
export type FiltrosDeOrdenesSolicitados = z.infer<typeof esquemaFiltrosDeOrdenes>;
export type ParamsOrden = z.infer<typeof esquemaParamsOrden>;
export type PropuestaDeLoteSolicitada = z.infer<typeof esquemaPropuestaDeLote>;
