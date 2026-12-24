import type { LugarDeLabor } from '../../../core/contratos/cultivos.contratos.js';

/** El lugar de una tarjeta en una siembra: se guarda y se le pasa a Cultivos sin interpretarlo. */
export interface LugarDeTarjeta {
  cicloId: string;
  /** Vacía: toda la siembra. */
  lugares: LugarDeLabor[];
}

/** Como llega: sin `lugares` falta decir en qué parte de la siembra. */
export interface LugarEscrito {
  cicloId: string | null;
  lugares?: LugarDeLabor[] | undefined;
}

/** El mismo lugar da la misma llave, venga de la base o del envío. */
export const llaveDelLugar = ({ cicloId, lugares }: LugarDeTarjeta): string =>
  JSON.stringify([cicloId, lugares.map(({ tipo, id, areaM2 }) => [tipo, id, Number(areaM2)]).sort()]);
