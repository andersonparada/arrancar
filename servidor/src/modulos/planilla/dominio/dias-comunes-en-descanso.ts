/**
 * El día común anotado en un asueto o descanso (BONI-1): el día ya está pagado y lo trabajado se paga además con 50 % más
 * (CT arts. 121 y 128). Se guarda, pero la planilla no se aprueba mientras quede alguno. Las horas extra ya llevan su
 * recargo y no se marcan.
 */
import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { ClaseDeNovedad } from './datos-de-novedad.js';
import { seTrabajoEnDescanso, type DescansoDelDia } from './dias-de-cuadrilla/descanso-o-asueto.js';
import { DIA_ENTERO, MEDIO } from './dias-de-cuadrilla/partes-del-dia.js';

export interface LoAnotadoEnElDia {
  clase: ClaseDeNovedad;
  cantidad: string | null;
  parteDelDia: string | null;
}

export const esDeDiaComun = (clase: ClaseDeNovedad): boolean => clase === 'dias' || clase === 'unidades';

/** La parte (diezmilésimas) que dice la novedad; las unidades sin parte escrita no la dicen. */
function parteEscrita({ clase, cantidad, parteDelDia }: LoAnotadoEnElDia): number | null {
  if (clase === 'dias') return Math.round(Number(cantidad ?? '0') * DIA_ENTERO);
  return !parteDelDia ? null : Math.round(Number(parteDelDia) * DIA_ENTERO);
}

/**
 * La parte del día que las novedades comunes dan por trabajada, sin pasar de un día. Unas unidades sin parte cuentan el día
 * entero, salvo en un medio asueto (24 y 31 de diciembre): pudieron ser de la mañana, que es día común.
 */
export function parteComun(anotado: readonly LoAnotadoEnElDia[], descanso: DescansoDelDia): number {
  const sinParte = descanso === 'mas_de_medio_dia' ? 0 : DIA_ENTERO;
  const suma = anotado
    .filter(({ clase }) => esDeDiaComun(clase))
    .reduce((total, novedad) => total + (parteEscrita(novedad) ?? sinParte), 0);
  return Math.min(DIA_ENTERO, suma);
}

export const hayQuePagarConRecargo = (descanso: DescansoDelDia, parte: number): boolean =>
  parte > 0 && seTrabajoEnDescanso(descanso, parte);

/** La parte que lleva recargo: en un medio asueto, lo que pasa de la mañana. */
export const parteConRecargo = (descanso: DescansoDelDia, parte: number): number =>
  descanso === 'mas_de_medio_dia' ? parte - MEDIO : parte;

/** Las horas (centésimas) de su jornada que se pagan con recargo. */
export const horasConRecargo = (descanso: DescansoDelDia, parte: number, jornada: number): number =>
  Math.round((jornada * parteConRecargo(descanso, parte)) / DIA_ENTERO);

/**
 * Lo que falta (centavos) cuando lo trabajado ya se pagó como día común: la mitad de la parte que llevaba recargo. No
 * cuenta lo que suba el séptimo.
 */
export function faltaDelRecargo(pagado: string, descanso: DescansoDelDia, parte: number): number {
  return Math.round((aCentavos(pagado) * parteConRecargo(descanso, parte)) / parte / 2);
}

/** Un día o unas unidades con lo que la planilla pagó por ellos. */
export type LoPagadoDelDia = LoAnotadoEnElDia & { pagado: string };

/** Lo producido cuando todo lo anotado son unidades de una misma unidad; nulo si no. */
export function loProducido(
  anotado: readonly (LoAnotadoEnElDia & { unidad?: string | null })[],
): { cantidad: string; unidad: string } | null {
  const unidades = new Set(anotado.map(({ clase, unidad }) => (clase === 'unidades' ? (unidad ?? 'unidad') : null)));
  const [unidad] = unidades;
  if (unidades.size !== 1 || !unidad) return null;
  const total = anotado.reduce((suma, { cantidad }) => suma + aCentavos(cantidad ?? '0'), 0);
  return { cantidad: deCentavos(total), unidad };
}

/** El día anotado cuya mañana sigue como día común en un medio asueto; las horas extra y lo demás no cuentan. */
export const mananaComun = <T extends LoAnotadoEnElDia>(
  anotado: readonly T[],
  descanso: DescansoDelDia,
): T | undefined => (descanso === 'mas_de_medio_dia' ? anotado.find(({ clase }) => clase === 'dias') : undefined);

/** Lo que vale (centavos) el medio día que sigue como común, según lo pagado por ese día anotado. */
function valorDeLaManana(anotado: readonly LoPagadoDelDia[], descanso: DescansoDelDia): number {
  const manana = mananaComun(anotado, descanso);
  return manana ? Math.round((aCentavos(manana.pagado) * MEDIO) / (parteEscrita(manana) || MEDIO)) : 0;
}

/** Lo pagado (centavos) que corresponde a lo que lleva recargo: todo, menos la mañana de un medio asueto. */
export function pagadoQueLlevaRecargo(anotado: readonly LoPagadoDelDia[], descanso: DescansoDelDia): number {
  const total = anotado.reduce((suma, { pagado }) => suma + aCentavos(pagado), 0);
  return total - valorDeLaManana(anotado, descanso);
}

/** La diferencia (centavos) de lo pagado como común, con la mañana de un medio asueto aparte. */
export function faltaDeLoPagado(anotado: readonly LoPagadoDelDia[], descanso: DescansoDelDia, parte: number): number {
  const conRecargo = pagadoQueLlevaRecargo(anotado, descanso);
  if (mananaComun(anotado, descanso)) return Math.round(Math.max(0, conRecargo) / 2);
  return faltaDelRecargo(deCentavos(conRecargo), descanso, parte);
}

/** Una persona con un día común en asueto o descanso, para el mensaje de la aprobación. */
export interface PersonaConDiaComun {
  nombre: string;
  fecha: string;
}

const MAXIMO_DE_NOMBRES = 5;

export class DiasComunesSinResolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'dias_comunes_en_descanso';

  constructor(pendientes: readonly PersonaConDiaComun[]) {
    const nombres = pendientes
      .slice(0, MAXIMO_DE_NOMBRES)
      .map(({ nombre, fecha }) => `${nombre} (${fecha.split('-').reverse().join('/')})`);
    const demas = pendientes.length - nombres.length;
    super(
      `No se puede aprobar: hay días comunes anotados en asueto o descanso, que se pagan además con 50 % más (CT arts. 121 y 128): ${nombres.join(', ')}${demas > 0 ? ` y ${demas} más` : ''}. Resuélvalos en la planilla.`,
    );
  }
}

export class DiaComunNoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'dia_comun_no_pendiente';

  constructor() {
    super('Esa persona ya no tiene un día común por resolver en esa fecha: vuelva a abrir la planilla.');
  }
}

export class DiaComunNoSeResuelveAsi extends ReglaDeNegocioInfringida {
  readonly codigo = 'dia_comun_no_se_resuelve_asi';
}
