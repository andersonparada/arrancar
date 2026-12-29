import { z } from 'zod';
import {
  decimalObligatorio,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Los componentes de un combo caben en un combo corriente; el tope evita solicitudes desmedidas. */
const MAXIMO_DE_COMPONENTES = 50;
const MAXIMO_DE_PRODUCTOS_POR_CAMBIO = 500;

const esquemaComponente = z.object({ productoId: z.uuid(), cantidad: decimalObligatorio(4) });

/** Forma de lo que llega al registrar o cambiar un producto; las reglas de negocio las revisa el dominio. */
export const esquemaProducto = z.object({
  nombre: textoObligatorio(120),
  codigo: textoOpcional(40),
  tipo: opcionObligatoria(['articulo', 'platillo', 'servicio', 'bien_sin_existencia', 'combo']),
  articuloId: idOpcional(),
  descarga: opcionOpcional(['existencia', 'receta', 'ninguna']),
  // Vacío es cero: solo vale si el precio se pacta en cada venta (lo revisa el dominio).
  precio: z.preprocess((valor) => (valor === null || valor === '' ? '0' : valor), decimalObligatorio(2)),
  precioAlVender: z.boolean().default(false),
  fueraDeBodega: z.boolean().default(false),
  categoriaDeVenta: textoOpcional(40),
  conceptoDeIngresoId: idOpcional(),
  claseFiscal: opcionObligatoria(['gravada', 'exenta']),
  // Vacío es «sin base legal»; sin el campo se conserva la que había.
  escenarioDeExencion: z
    .preprocess((valor) => (valor === '' ? null : valor), z.coerce.number().int().min(1).max(99).nullable())
    .optional(),
  activo: z.boolean().default(true),
  componentes: z.array(esquemaComponente).max(MAXIMO_DE_COMPONENTES).default([]),
});

export const esquemaParamsProducto = z.object({ productoId: z.uuid() });

export const esquemaVenderSinControl = z.object({
  productoIds: z.array(z.uuid()).min(1, 'Elija al menos un producto.').max(MAXIMO_DE_PRODUCTOS_POR_CAMBIO),
});

export const esquemaVincularArticulo = z.object({ articuloId: idObligatorio() });

export type ProductoSolicitado = z.infer<typeof esquemaProducto>;
export type VenderSinControlSolicitado = z.infer<typeof esquemaVenderSinControl>;
export type VincularArticuloSolicitado = z.infer<typeof esquemaVincularArticulo>;
export type ParamsProducto = z.infer<typeof esquemaParamsProducto>;
