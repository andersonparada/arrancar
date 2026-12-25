/** Lo que se le dice a quien va a entregar lo retenido. No bloquea y nunca lleva cifras ni nombres. */
import type { MotivoDeAviso } from './retencion.js';

export const TEXTOS_DE_LA_RETENCION: Readonly<Record<MotivoDeAviso, string>> = {
  alimentos_posteriores:
    'Después de retener este dinero llegó una orden de alimentos. Según lo anotado de su oficio, no alcanza este pago. ' +
    'Revise el oficio antes de entregar: si menciona pensiones vencidas o dinero ya retenido, no pague y corrija la orden.',
  otra_orden_de_alimentos:
    'Después de retener este dinero llegó otra orden de alimentos, con otra fecha. Se puede entregar; avise al juzgado.',
  sin_medir:
    'Hay demasiadas órdenes o cambios por autorizar de esta persona para calcular cuánto se puede entregar: todo lo ' +
    'retenido queda en disputa. Resuelva las solicitudes pendientes.',
};
