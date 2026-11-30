import { cuotasDelMovimiento } from './cuotas-del-movimiento.sql.js';
import { desgloseDelMovimiento } from './desglose-del-movimiento.sql.js';

/** Lo que cuelga de un movimiento y se trae junto con él: su reparto por concepto y sus cuotas. */
export const detallesDelMovimiento = { desglose: desgloseDelMovimiento, cuotas: cuotasDelMovimiento };
