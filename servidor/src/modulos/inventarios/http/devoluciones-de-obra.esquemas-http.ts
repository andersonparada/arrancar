import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const renglon = z.object({
  movimientoDeSalidaId: idObligatorio(),
  cantidad: decimalObligatorio(4),
  unidadId: idOpcional(),
});

/** La devolución de una salida a obra (U-7): cada renglón dice qué movimiento de la salida devuelve y cuánto. */
export const esquemaDevolucionDeObra = z.object({
  fecha: fechaObligatoria(),
  observaciones: textoOpcional(500),
  renglones: z.array(renglon).min(1, 'Agregue al menos un renglón.').max(200),
});

export type DevolucionDeObraSolicitada = z.infer<typeof esquemaDevolucionDeObra>;
