import type { GuardadoDeLaEmpresa } from '../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { FaltaDeDondeSalio } from './errores-del-dinero-guardado.js';
import type { OrigenDelEfectivo, SentidoDelPago } from './pago-de-documento.js';

export interface EfectivoPorDecidir {
  sentido: SentidoDelPago;
  origen: OrigenDelEfectivo | null;
  fecha: string;
  /** El inicio de la empresa en Arrancar: lo pagado antes ya no estaba al contar. */
  fechaDeInicio: string | null;
  /** El inicio de la contabilidad, que puede ser posterior; `null` sin Contabilidad. */
  fechaDeInicioContable: string | null;
  estado: GuardadoDeLaEmpresa;
}

export interface DecisionDelEfectivo {
  /** El sistema saca (o mete) el dinero guardado. */
  mueve: boolean;
  avisos: string[];
}

export type FechasDelEfectivo = Pick<
  EfectivoPorDecidir,
  'fecha' | 'fechaDeInicio' | 'fechaDeInicioContable' | 'estado'
>;

const NADA: DecisionDelEfectivo = { mueve: false, avisos: [] };
const ANTES_DE_LA_CONTABILIDAD = {
  pago: 'Se pagó antes de empezar la contabilidad en Arrancar. No baja la caja ni el banco; su contador lo revisa.',
  devolucion:
    'Se devolvió antes de empezar la contabilidad en Arrancar. No entra al dinero guardado; su contador lo revisa.',
} as const;
export const ANTES_DEL_PRIMER_CONTEO =
  'Se pagó antes de contar el dinero por primera vez. No baja del dinero guardado, porque ese conteo ya lo tomó en cuenta. Si en realidad se pagó después, corrija la fecha.';
const EN_EL_TURNO = 'Anótelo también en ese turno.';
const SI_SALIO_DEL_TURNO = 'Si salió de la caja de un turno, anótelo también en ese turno.';

/**
 * LC-DP-9: si el efectivo de un pago o una devolución mueve el dinero guardado.
 * @throws FaltaDeDondeSalio si la empresa tiene las dos cosas y no se dijo.
 */
export function decidirElEfectivo(entrada: EfectivoPorDecidir): DecisionDelEfectivo {
  const { sentido, origen, estado } = entrada;
  if (sentido === 'pago' && estado.antesDelPrimerConteo) return { mueve: false, avisos: [ANTES_DEL_PRIMER_CONTEO] };
  if (anteriorAlInicio(entrada)) return NADA;
  if (anteriorALaContabilidad(entrada)) return { mueve: false, avisos: [ANTES_DE_LA_CONTABILIDAD[sentido]] };
  if (sentido === 'devolucion') return { mueve: estado.llevaDineroGuardado && origen !== 'turno', avisos: [] };
  return decidirElPago(entrada);
}

/**
 * Si lo pagado ese día puede mover el dinero guardado: la misma regla que `decidirElEfectivo`, para preguntar solo lo
 * que después se va a tomar en cuenta.
 */
export const cuentaElGuardado = (entrada: FechasDelEfectivo): boolean =>
  entrada.estado.llevaDineroGuardado && !anteriorAlInicio(entrada) && !anteriorALaContabilidad(entrada);

const anteriorAlInicio = ({ fecha, fechaDeInicio }: FechasDelEfectivo): boolean =>
  fechaDeInicio !== null && fecha < fechaDeInicio;

/** Lo pagado antes de la contabilidad va contra la apertura: una salida dejaría la puente sin con qué saldarse. */
function anteriorALaContabilidad({ fecha, fechaDeInicioContable, estado }: FechasDelEfectivo): boolean {
  return estado.llevaDineroGuardado && fechaDeInicioContable !== null && fecha < fechaDeInicioContable;
}

function decidirElPago({ origen, estado }: EfectivoPorDecidir): DecisionDelEfectivo {
  const { llevaDineroGuardado, conCajasDeTurno } = estado;
  if (!llevaDineroGuardado) return { mueve: false, avisos: conCajasDeTurno ? [SI_SALIO_DEL_TURNO] : [] };
  if (!conCajasDeTurno) return { mueve: true, avisos: [] };
  if (origen === null) throw new FaltaDeDondeSalio();
  return origen === 'guardado' ? { mueve: true, avisos: [] } : { mueve: false, avisos: [EN_EL_TURNO] };
}
