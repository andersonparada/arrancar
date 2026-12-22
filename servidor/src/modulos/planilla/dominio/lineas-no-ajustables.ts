import type { Naturaleza } from './naturalezas.js';

/** Son reflejo de un documento o de un cálculo: a mano pagarían dos veces, cobrarían lo perdonado o descuadrarían el IGSS. */
const POR_QUE_NO_SE_AJUSTA: Partial<Record<Naturaleza, string>> = {
  reintegro_de_descuento: 'Anule el reintegro y regístrelo con el monto correcto',
  condonacion_de_deuda:
    'El monto sale de la condonación registrada y no se cambia en el recibo; si está mal, consulte a su contador',
  condonacion_aplicada:
    'El monto sale de la condonación registrada y no se cambia en el recibo; si está mal, consulte a su contador',
  igss_laboral_asumida: 'Se calcula sola con la cuota del IGSS',
};

/** Qué decir al rechazar el ajuste a mano de una línea de esa naturaleza; `undefined` si sí se ajusta. */
export const porQueNoSeAjusta = (naturaleza: Naturaleza): string | undefined => POR_QUE_NO_SE_AJUSTA[naturaleza];
