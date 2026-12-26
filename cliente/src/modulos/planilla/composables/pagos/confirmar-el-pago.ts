import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { EdicionDePago } from './edicion-de-pago';
import { resumenDelPago, type DatosDelResumen } from './resumen-del-pago';

/** La pregunta de sí o no con el resumen de lo que va a pasar. */
export function confirmarElPago(edicion: EdicionDePago, datos: DatosDelResumen): Promise<boolean> {
  return usarAvisos().confirmar({
    titulo: 'Confirmar el pago',
    mensaje: resumenDelPago(edicion, datos),
    textoConfirmar: 'Pagar',
  });
}
