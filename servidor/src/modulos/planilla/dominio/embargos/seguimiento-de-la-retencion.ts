/**
 * Qué falta hacer con lo retenido y con cuánta prisa: el plazo para resolver lo disputado, los alimentos que se quedan sin
 * nada y lo que todavía no consta que se informó al juzgado (`docs/modulos/diseno-planilla.md` §43.6 y §43.12). Nada de
 * esto se guarda ni cambia cuánto se puede pagar.
 */
import { esEmbargo, type ClaseDeDescuento } from '../datos-de-descuento.js';
import type { EstadoDeLaLinea } from './partes-de-la-retencion.js';
import type { MotivoDeAviso } from './retencion.js';

export type MotivoDeInforme = 'no_alcanza' | 'disputa' | 'pide_aclaracion';

export interface LineaQueSeSigue {
  clase: ClaseDeDescuento;
  /** Lo retenido, en centavos. */
  monto: number;
  /** El día en que se aprobó la planilla (Guatemala). */
  aprobadaEl: string;
  /** La orden pidió más de lo que se retuvo. */
  noCupo: boolean;
  /** Consta un informe al juzgado que cubre esta planilla. */
  informada: boolean;
}

export interface Seguimiento {
  diasDesdeLaAprobacion: number;
  porInformar: MotivoDeInforme[];
  /** Una orden de alimentos a la que de este período no le llega nada. */
  alimentosEnCero: boolean;
  urgente: boolean;
  /** Algo sigue sin resolver y ya pasó el plazo de la empresa. */
  vencido: boolean;
}

interface Medido {
  estado: EstadoDeLaLinea;
  avisos: readonly MotivoDeAviso[];
}

const hayDisputa = ({ porPagar, enDisputa }: EstadoDeLaLinea): boolean => porPagar > 0 && enDisputa > 0;

const pideAclaracion = ({ porPagar, situacion }: EstadoDeLaLinea): boolean => porPagar > 0 && situacion !== null;

export function motivosPorInformar(linea: LineaQueSeSigue, { estado, avisos }: Medido): MotivoDeInforme[] {
  if (!esEmbargo(linea.clase) || linea.informada) return [];
  const motivos: [MotivoDeInforme, boolean][] = [
    ['no_alcanza', linea.clase === 'embargo_alimentos' && (linea.noCupo || linea.monto === 0)],
    ['disputa', hayDisputa(estado) || avisos.includes('otra_orden_de_alimentos')],
    ['pide_aclaracion', pideAclaracion(estado)],
  ];
  return motivos.flatMap(([motivo, falta]) => (falta ? [motivo] : []));
}

/** No se retuvo nada (tampoco si se fijó en cero a mano, que no deja pendiente), o lo retenido no puede salir: está todo frenado y nada se ha entregado. */
function alimentosEnCero({ clase, monto }: LineaQueSeSigue, estado: EstadoDeLaLinea): boolean {
  if (clase !== 'embargo_alimentos') return false;
  if (monto === 0) return true;
  const { porPagar, pagado, impedimento, sinDisputa, liberada } = estado;
  return porPagar > 0 && pagado === 0 && (impedimento !== null || sinDisputa.monto + liberada.monto === 0);
}

export const diasEntre = (desde: string, hasta: string): number =>
  Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000));

export function seguimientoDe(
  linea: LineaQueSeSigue,
  medido: Medido & { hoy: string; plazoEnDias: number },
): Seguimiento {
  const { estado, hoy, plazoEnDias } = medido;
  const porInformar = motivosPorInformar(linea, medido);
  const enCero = alimentosEnCero(linea, estado);
  const pendiente = porInformar.length > 0 || hayDisputa(estado) || pideAclaracion(estado);
  const diasDesdeLaAprobacion = diasEntre(linea.aprobadaEl, hoy);
  return {
    diasDesdeLaAprobacion,
    porInformar,
    alimentosEnCero: enCero,
    urgente: estado.urgente || enCero,
    vencido: pendiente && diasDesdeLaAprobacion > plazoEnDias,
  };
}
