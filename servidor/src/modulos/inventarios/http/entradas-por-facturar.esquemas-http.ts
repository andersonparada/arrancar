import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const precio = z.object({
  /** El total de la línea, como lo dice el vale. */
  monto: decimalObligatorio(2),
  precioConIva: z.boolean().default(true),
  combustible: z
    .object({ combustibleId: z.uuid(), galones: decimalObligatorio(4) })
    .nullish()
    .default(null),
});

const loteNuevo = z.object({
  codigo: textoObligatorio(40),
  fechaDeVencimiento: fechaOpcional(),
  fechaDeFabricacion: fechaOpcional(),
});

const renglon = z
  .object({
    articuloId: idObligatorio(),
    loteId: idOpcional(),
    loteNuevo: loteNuevo.nullish().default(null),
    cantidad: decimalObligatorio(4),
    unidadId: idOpcional(),
    precio: precio.nullish().default(null),
  })
  .refine((r) => !(r.loteId && r.loteNuevo), 'Elija un lote o escriba uno nuevo, no los dos.');

/** La pantalla genera la clave al abrirse: con mala señal el reintento no duplica. */
const claveDeIdempotencia = z.uuid();

export const esquemaEntradaPorFacturar = z.object({
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  proveedorId: idObligatorio(),
  numeroDeVale: textoOpcional(60),
  recibidoPor: textoOpcional(150),
  observaciones: textoOpcional(500),
  claveDeIdempotencia,
  renglones: z.array(renglon).min(1, 'Agregue al menos un renglón.').max(200),
});

export const esquemaPrecio = z.object({
  precios: z.array(precio.extend({ orden: z.number().int().positive() })).max(200),
});

export const esquemaDevolucionPorFacturar = z.object({
  fecha: fechaObligatoria(),
  motivo: textoObligatorio(150),
  seLaLlevo: textoObligatorio(150),
  observaciones: textoOpcional(500),
  claveDeIdempotencia,
  renglones: z
    .array(
      z.object({
        movimientoDeEntradaId: z.uuid(),
        cantidad: decimalObligatorio(4),
        unidadId: idOpcional(),
      }),
    )
    .min(1, 'Agregue al menos un renglón.')
    .max(200),
});

export const esquemaFiltrosPorFacturar = z.object({
  proveedorId: z.uuid().optional(),
  bodegaId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
});

/** La subida solo lleva el archivo: el motivo del reemplazo va en la dirección. */
export const esquemaMotivoDeLaFoto = z.object({ motivo: z.string().max(300).optional() });

export type EntradaPorFacturarSolicitada = z.infer<typeof esquemaEntradaPorFacturar>;
export type PrecioDeEntradaSolicitado = z.infer<typeof esquemaPrecio>;
export type DevolucionPorFacturarSolicitada = z.infer<typeof esquemaDevolucionPorFacturar>;
export type FiltrosPorFacturarSolicitados = z.infer<typeof esquemaFiltrosPorFacturar>;
export type MotivoDeLaFotoSolicitado = z.infer<typeof esquemaMotivoDeLaFoto>;
