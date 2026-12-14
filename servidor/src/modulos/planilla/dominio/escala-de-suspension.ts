import { mesesCumplidos } from './calculo/calendario-de-calculo.js';
import type { EscalonDeSuspension } from './cifras.js';
import { sumarDias } from './periodos-de-planilla.js';

/** La antigüedad se cuenta desde `desde` (`antiguedad_desde` de la relación) hasta el día en que empieza la suspensión. */
export interface AntiguedadParaLaEscala {
  desde: string;
  hasta: string;
}

/**
 * Si la antigüedad llega al escalón. Se cuenta en meses de calendario cumplidos (el mes termina la víspera del día en que
 * empezó; LOJ art. 45 c). Con `mayor_o_igual` basta cumplir el mínimo; con `mayor` debe pasarlo por al menos un día:
 * exactamente 2 meses no alcanza, 2 meses y 1 día sí (CT art. 67).
 */
export function alcanzaElEscalon(escalon: EscalonDeSuspension, { desde, hasta }: AntiguedadParaLaEscala): boolean {
  const hastaElDia = escalon.comparacion === 'mayor' ? sumarDias(hasta, -1) : hasta;
  return mesesCumplidos(desde, hastaElDia) >= escalon.antiguedadMinimaMeses;
}

/**
 * El escalón de CT art. 67 que cubre a un trabajador sin IGSS suspendido: el de mayor antigüedad mínima que alcanza.
 * `escalones` son los vigentes en la fecha de la suspensión (uno por antigüedad mínima). `null` si aún no llega al primero.
 */
export function escalonQueCorresponde(
  escalones: readonly EscalonDeSuspension[],
  antiguedad: AntiguedadParaLaEscala,
): EscalonDeSuspension | null {
  const cumplidos = escalones.filter((escalon) => alcanzaElEscalon(escalon, antiguedad));
  return cumplidos.reduce<EscalonDeSuspension | null>(
    (mejor, escalon) => (mejor && mejor.antiguedadMinimaMeses > escalon.antiguedadMinimaMeses ? mejor : escalon),
    null,
  );
}
