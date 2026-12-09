import { z } from 'zod';
import {
  decimalOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
} from '../../core/compartido/http/esquemas-comunes.js';

const esquemaProducto = z.object({
  articuloId: idObligatorio(),
  destinoId: idOpcional(),
  papel: opcionObligatoria(['principal', 'coproducto', 'subproducto']),
  precioDeReferencia: decimalOpcional(6),
  costosDeVentaEstimados: decimalOpcional(2),
  cuentaEnProduccion: z.boolean().default(false),
  mermaNormalPct: decimalOpcional(2),
});

/** Una fila del Excel de productos: el cultivo al que se agrega y los datos del producto. */
export const esquemaProductoConCultivo = esquemaProducto.extend({ cultivoId: idObligatorio() });

/** Forma de la lista completa de productos de un cultivo; las reglas de negocio las revisa el dominio. */
export const esquemaProductosDeCultivo = z.object({ productos: z.array(esquemaProducto).max(50) });

export type ProductoConCultivoSolicitado = z.infer<typeof esquemaProductoConCultivo>;
export type ProductosDeCultivoSolicitados = z.infer<typeof esquemaProductosDeCultivo>;
