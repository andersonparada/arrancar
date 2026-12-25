import { periodoQueContiene, sumarDias, ultimoDiaDelMes, type Periodo } from '../periodos-de-planilla.js';
import type { PeriodoAprobado, PersonaDelMes, TramoDeRelacion } from './datos-de-la-cuota-minima.js';

/**
 * Los períodos de un grupo que se declaran en un mes: los que **terminan** en él (la regla del mes de seguridad social).
 * `mes` es su primer día.
 */
export function periodosDelMes(grupo: Pick<PersonaDelMes, 'periodicidad' | 'fechaAncla'>, mes: string): Periodo[] {
  const ultimo = ultimoDiaDelMes(mes);
  const periodos: Periodo[] = [];
  let periodo = periodoQueContiene(grupo, mes);
  while (periodo.hasta <= ultimo) {
    periodos.push(periodo);
    periodo = periodoQueContiene(grupo, sumarDias(periodo.hasta, 1));
  }
  return periodos;
}

/** Cada día de los períodos, en orden. */
export function diasDe(periodos: readonly Periodo[]): string[] {
  return periodos.flatMap(({ desde, hasta }) => {
    const dias: string[] = [];
    for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) dias.push(dia);
    return dias;
  });
}

/** Si alguna relación estaba vigente ese día (con varias, cada día cuenta una vez). */
export const enRelacion = (relaciones: readonly TramoDeRelacion[], dia: string): boolean =>
  relaciones.some(({ desde, hasta }) => desde <= dia && (hasta === null || hasta >= dia));

const estaAprobado = (aprobados: readonly PeriodoAprobado[], grupoId: string, periodo: Periodo): boolean =>
  aprobados.some((uno) => uno.grupoId === grupoId && uno.desde === periodo.desde && uno.hasta === periodo.hasta);

/** Los períodos del mes de la persona que ya tienen su planilla aprobada. */
export function periodosAprobadosDe(
  persona: PersonaDelMes,
  aprobados: readonly PeriodoAprobado[],
  mes: string,
): Periodo[] {
  return periodosDelMes(persona, mes).filter((periodo) => estaAprobado(aprobados, persona.grupoId, periodo));
}

/**
 * Si falta alguna planilla del mes: un período en cuyo último día alguien del grupo seguía en la empresa y que no tiene
 * planilla ordinaria aprobada (a quien salió antes lo cubre su finiquito).
 */
export function faltanPlanillasDelMes(
  personas: readonly PersonaDelMes[],
  aprobados: readonly PeriodoAprobado[],
  mes: string,
): boolean {
  return personas.some((persona) =>
    periodosDelMes(persona, mes).some(
      (periodo) => enRelacion(persona.relaciones, periodo.hasta) && !estaAprobado(aprobados, persona.grupoId, periodo),
    ),
  );
}
