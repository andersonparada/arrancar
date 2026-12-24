/**
 * Lo que se paga a la cuadrilla de temporada, sacado de sus jornales: neto por quincena, cuotas del IGSS por mes y
 * prestaciones en dos partes. Cada pago es la diferencia de dos acumulados, así los totales salen exactos.
 */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import {
  BASE_DEL_JORNAL,
  FACTORES,
  LABORES_DE_TEMPORADA,
  LUNES_DE_LA_TEMPORADA,
  SEMANAS_DE_JUNIO,
  TARIFA_DE_CULTIVOS,
} from './datos.js';
import { finDeMes } from './plan.js';

/** El sábado, de referencia, de la semana `n` de la temporada. */
export const sabadoDe = (semana: number): string => sumarDias(LUNES_DE_LA_TEMPORADA, 7 * semana + 5);

/** Una parte en diezmilésimas, redondeada al centavo. */
const porcion = (centavos: number, factor: number): number => Math.round((centavos * factor) / 10_000);

export const jornalesDe = (semanas: (semana: number) => boolean = () => true): number =>
  LABORES_DE_TEMPORADA.filter(([semana]) => semanas(semana)).reduce((suma, [, , , jornales]) => suma + jornales, 0);

export const brutoDe = (jornales: number): number => jornales * TARIFA_DE_CULTIVOS;
export const netoDe = (jornales: number): number =>
  brutoDe(jornales) - porcion(jornales * BASE_DEL_JORNAL, FACTORES.laboral);
export const cuotasDe = (jornales: number): number => porcion(jornales * BASE_DEL_JORNAL, FACTORES.igss);

export interface PagoDeTemporada {
  /** Fecha de referencia. */
  fecha: string;
  monto: number;
}

/** Junta las semanas por su período y paga la diferencia del acumulado. */
function porPeriodo(periodoDe: (sabado: string) => string, acumulado: (jornales: number) => number) {
  const semanas = [...new Set(LABORES_DE_TEMPORADA.map(([semana]) => semana))];
  const periodos = [...new Set(semanas.map((semana) => periodoDe(sabadoDe(semana))))];
  let pagado = 0;
  return periodos.map((periodo) => {
    const hasta = jornalesDe((semana) => periodoDe(sabadoDe(semana)) <= periodo);
    const monto = acumulado(hasta) - pagado;
    pagado += monto;
    return { periodo, monto };
  });
}

const quincenaDe = (fecha: string): string =>
  Number(fecha.slice(8)) <= 15 ? `${fecha.slice(0, 7)}-15` : finDeMes(fecha.slice(0, 7));

export const netosPorQuincena = (): PagoDeTemporada[] =>
  porPeriodo(quincenaDe, netoDe).map(({ periodo, monto }) => ({ fecha: periodo, monto }));

/** El IGSS de cada mes se paga el 19 del siguiente (a más tardar el 20). */
export const cuotasPorMes = (): PagoDeTemporada[] =>
  porPeriodo((sabado) => sabado.slice(0, 7), cuotasDe).map(({ periodo, monto }) => ({
    fecha: `${sumarDias(finDeMes(periodo), 1).slice(0, 7)}-19`,
    monto,
  }));

/** El Bono 14 de junio en julio; el resto, con la indemnización, al terminar la cuadrilla el 31 de octubre. */
export function prestaciones(): [PagoDeTemporada, PagoDeTemporada] {
  const total = porcion(jornalesDe() * BASE_DEL_JORNAL, FACTORES.prestaciones);
  const bono14 = porcion(jornalesDe((semana) => semana < SEMANAS_DE_JUNIO) * BASE_DEL_JORNAL, FACTORES.bono14);
  return [
    { fecha: '2026-07-15', monto: bono14 },
    { fecha: '2026-10-31', monto: total - bono14 },
  ];
}
