import { z } from 'zod';
import {
  decimalObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Los componentes de un combo caben en un combo corriente; el tope evita solicitudes desmedidas. */
const MAXIMO_DE_COMPONENTES = 50;

const esquemaComponente = z.object({ productoId: z.uuid(), cantidad: decimalObligatorio(4) });

/** Forma de lo que llega al registrar o cambiar un producto; las reglas de negocio las revisa el dominio. */
export const esquemaProducto = z.object({
  nombre: textoObligatorio(120),
  codigo: textoOpcional(40),
  tipo: opcionObligatoria(['articulo', 'platillo', 'servicio', 'bien_sin_existencia', 'combo']),
  articuloId: idOpcional(),
  descarga: opcionOpcional(['existencia', 'receta', 'ninguna']),
  precio: decimalObligatorio(2),
  categoriaDeVenta: textoOpcional(40),
  conceptoDeIngresoId: idOpcional(),
  claseFiscal: opcionObligatoria(['gravada', 'exenta']),
  activo: z.boolean().default(true),
  componentes: z.array(esquemaComponente).max(MAXIMO_DE_COMPONENTES).default([]),
});

export const esquemaParamsProducto = z.object({ productoId: z.uuid() });

export type ProductoSolicitado = z.infer<typeof esquemaProducto>;
export type ParamsProducto = z.infer<typeof esquemaParamsProducto>;
