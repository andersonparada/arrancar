import type { GuardadoDeLaEmpresa } from '../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { FaltaDeDondeSalio } from './errores-del-dinero-guardado.js';
import type { OrigenDelEfectivo, SentidoDelPago } from './pago-de-documento.js';

export interface EfectivoPorDecidir {
  sentido: SentidoDelPago;
  origen: OrigenDelEfectivo | null;
  fecha: string;
  /** El inicio de la empresa en Arrancar: lo pagado antes ya no estaba al contar. */
  fechaDeInicio: string | null;
  estado: GuardadoDeLaEmpresa;
}

export interface DecisionDelEfectivo {
  /** El sistema saca (o mete) el dinero guardado. */
  mueve: boolean;
  avisos: string[];
}

const NADA: DecisionDelEfectivo = { mueve: false, avisos: [] };
const EN_EL_TURNO = 'Anótelo también en ese turno.';
const SI_SALIO_DEL_TURNO = 'Si salió de la caja de un turno, anótelo también en ese turno.';

/**
 * LC-DP-9: si el efectivo de un pago o una devolución mueve el dinero guardado.
 * @throws FaltaDeDondeSalio si la empresa tiene las dos cosas y no se dijo.
 */
export function decidirElEfectivo(entrada: EfectivoPorDecidir): DecisionDelEfectivo {
  const { sentido, origen, fecha, fechaDeInicio, estado } = entrada;
  if (fechaDeInicio !== null && fecha < fechaDeInicio) return NADA;
  if (sentido === 'devolucion') return { mueve: estado.llevaDineroGuardado && origen !== 'turno', avisos: [] };
  return decidirElPago(entrada);
}

function decidirElPago({ origen, estado }: EfectivoPorDecidir): DecisionDelEfectivo {
  const { llevaDineroGuardado, conCajasDeTurno } = estado;
  if (!llevaDineroGuardado) return { mueve: false, avisos: conCajasDeTurno ? [SI_SALIO_DEL_TURNO] : [] };
  if (!conCajasDeTurno) return { mueve: true, avisos: [] };
  if (origen === null) throw new FaltaDeDondeSalio();
  return origen === 'guardado' ? { mueve: true, avisos: [] } : { mueve: false, avisos: [EN_EL_TURNO] };
}
