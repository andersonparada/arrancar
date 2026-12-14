import { z } from 'zod';
import { decimalObligatorio, idObligatorio, idOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** De qué bodega y cuánto sale de Inventarios (cantidad con hasta 3 decimales, en la unidad base del artículo). */
export const camposDeDescarga = {
  bodegaId: idObligatorio(),
  cantidad: decimalObligatorio(3),
  conceptoDeGastoId: idOpcional(),
  loteId: idOpcional(),
};

/** La descarga de una aplicación: opcional, sin ella solo se registra. */
export const esquemaDescarga = z
  .object(camposDeDescarga)
  .strict()
  .nullish()
  .transform((descarga) => descarga ?? null);
