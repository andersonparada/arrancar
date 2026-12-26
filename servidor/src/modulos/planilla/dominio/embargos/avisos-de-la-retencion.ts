/** Lo que se le dice a quien va a entregar lo retenido. No bloquea y nunca lleva cifras ni nombres. */
import type { MotivoDeAviso } from './retencion.js';

export const TEXTOS_DE_LA_RETENCION: Readonly<Record<MotivoDeAviso, string>> = {
  alimentos_posteriores:
    'Después de retener este dinero llegó una orden de alimentos. Según lo anotado de su oficio, no alcanza este pago. ' +
    'Revise el oficio antes de entregar: si menciona pensiones vencidas o dinero ya retenido, no pague y corrija la orden.',
  otra_orden_de_alimentos:
    'Después de retener este dinero llegó otra orden de alimentos. Lea su oficio antes de entregar: si alcanza dinero ' +
    'ya retenido o manda no entregarlo, no pague y pida instrucciones al juzgado. Si no, entregue solo lo que no está ' +
    'en disputa e informe a los dos juzgados.',
  sin_medir:
    'Hay demasiadas órdenes o cambios por autorizar de esta persona para calcular cuánto se puede entregar: todo lo ' +
    'retenido queda en disputa. Resuelva las solicitudes pendientes.',
};

const SIN_ENTREGAR = 'y todavía no lo entregó, no lo entregue y anule el pago; si ya lo entregó, informe';

/** Los mismos avisos cuando el pago ya quedó registrado: ya no se puede decir «no pague». */
export const TEXTOS_TRAS_PAGAR: Readonly<Record<MotivoDeAviso, string>> = {
  alimentos_posteriores:
    'Después de retener este dinero llegó una orden de alimentos. Revise su oficio. ' +
    `Si menciona pensiones vencidas o dinero ya retenido ${SIN_ENTREGAR} al juzgado.`,
  otra_orden_de_alimentos:
    'Después de retener este dinero llegó otra orden de alimentos. Lea su oficio. ' +
    `Si alcanza este dinero o manda no entregarlo ${SIN_ENTREGAR} a los dos juzgados.`,
  sin_medir: TEXTOS_DE_LA_RETENCION.sin_medir,
};
