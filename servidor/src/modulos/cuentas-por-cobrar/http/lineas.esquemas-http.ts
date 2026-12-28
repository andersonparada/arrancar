import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  idObligatorio,
  idOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const MAXIMO_DE_LOTES = 100;

/** De qué lote sale y cuánto; `productoId`, el componente de un combo. */
const lotePedido = z.object({
  productoId: idOpcional(),
  loteId: idObligatorio(),
  cantidad: decimalObligatorio(4),
});

/** Una línea pedida: producto, cantidad y descuento; el precio lo pone el servidor, salvo quien puede escribirlo (S-09). */
export const esquemaDeLinea = z.object({
  productoId: idObligatorio(),
  loteId: idOpcional(),
  lotes: z.array(lotePedido).max(MAXIMO_DE_LOTES).optional(),
  lotesPorRegistrar: z.array(idObligatorio()).max(MAXIMO_DE_LOTES).optional(),
  menuId: idOpcional(),
  cantidad: decimalObligatorio(4),
  /** Se llama distinto que el `precioUnitario` de la factura, que no pide permiso. */
  precioAlVender: decimalOpcional(2),
  descuento: z
    .object({ tipo: z.enum(['monto', 'porcentaje']), valor: decimalObligatorio(2) })
    .nullish()
    .transform((descuento) => descuento ?? null),
});
