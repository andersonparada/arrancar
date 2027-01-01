import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  idObligatorio,
  idOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const MAXIMO_DE_LOTES = 100;
const MAXIMO_DE_OPCIONES = 200;
const MAXIMO_DE_ARTICULOS = 20;

/** De qué lote sale y cuánto; `productoId`, el componente de un combo. */
const lotePedido = z.object({
  productoId: idOpcional(),
  loteId: idObligatorio(),
  cantidad: decimalObligatorio(4),
});

/** Lo elegido de un ingrediente de lo que se hace al momento, para toda la línea. */
const opcionPedida = z.object({
  productoId: idOpcional(),
  renglonId: idObligatorio(),
  articulos: z
    .array(z.object({ articuloId: idObligatorio(), veces: decimalObligatorio(4) }))
    .max(MAXIMO_DE_ARTICULOS)
    .default([]),
  sin: decimalOpcional(4).transform((valor) => valor ?? '0'),
});

/** Una línea pedida: producto, cantidad y descuento; el precio lo pone el servidor, salvo quien puede escribirlo (S-09). */
export const esquemaDeLinea = z.object({
  productoId: idObligatorio(),
  loteId: idOpcional(),
  lotes: z.array(lotePedido).max(MAXIMO_DE_LOTES).optional(),
  lotesPorRegistrar: z.array(idObligatorio()).max(MAXIMO_DE_LOTES).optional(),
  menuId: idOpcional(),
  opciones: z.array(opcionPedida).max(MAXIMO_DE_OPCIONES).optional(),
  cantidad: decimalObligatorio(4),
  /** Se llama distinto que el `precioUnitario` de la factura, que no pide permiso. */
  precioAlVender: decimalOpcional(2),
  /** «Deme Q25»: lo que se cobra por la línea; `cantidad` debe ser la de ese monto. */
  monto: decimalOpcional(2),
  descuento: z
    .object({ tipo: z.enum(['monto', 'porcentaje']), valor: decimalObligatorio(2) })
    .nullish()
    .transform((descuento) => descuento ?? null),
});
