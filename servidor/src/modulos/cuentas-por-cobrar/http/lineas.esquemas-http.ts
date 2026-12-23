import { z } from 'zod';
import { decimalObligatorio, idObligatorio, idOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Una línea pedida: producto, cantidad y descuento; el precio lo pone el servidor (S-09). */
export const esquemaDeLinea = z.object({
  productoId: idObligatorio(),
  loteId: idOpcional(),
  menuId: idOpcional(),
  cantidad: decimalObligatorio(4),
  descuento: z
    .object({ tipo: z.enum(['monto', 'porcentaje']), valor: decimalObligatorio(2) })
    .nullish()
    .transform((descuento) => descuento ?? null),
});
