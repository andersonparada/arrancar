import { CLAVES_DE_COMISION } from './calculo/comision.js';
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

const SIGUE_A_LA_COMISION = 'Sale de la comisión: ajuste la línea de la comisión y se vuelve a calcular';

/** Qué decir al rechazar el ajuste a mano de una línea; `undefined` si sí se ajusta. */
export const porQueNoSeAjusta = (linea: {
  naturaleza: Naturaleza;
  claveDeSistema: string | null;
}): string | undefined =>
  CLAVES_DE_COMISION.has(linea.claveDeSistema ?? '') ? SIGUE_A_LA_COMISION : POR_QUE_NO_SE_AJUSTA[linea.naturaleza];
