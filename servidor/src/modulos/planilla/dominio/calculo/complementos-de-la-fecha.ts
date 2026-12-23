import type { ComplementoAlMinimo } from './entrada.js';
import { aEntero, esMenor, por, restar, type Fraccion } from './fraccion.js';
import type { ComplementoPagado } from './ya-pagado.js';

/** Todo lo que se sabe de un día de una persona para completarlo (PL-DIA §4.4). Los montos, en centavos. */
export interface DiaPorCompletar {
  /** Salario ordinario de la fecha por días, horas ordinarias y tareas; sin extras ni montos. */
  ganado: number;
  /** De lo ganado, lo de las labores que se suman al día (parte cero). */
  aparte: number;
  trabajada: Fraccion;
  cuenta: Fraccion;
  /** Mínimo de un día completo con la proporción de la jornada; `null` si no se sabe. */
  minimo: Fraccion | null;
  /** Jornal pactado por día completo; `null` sin salario pactado. */
  jornal: Fraccion | null;
  /** ¿Hay tareas u horas ordinarias que ocupan parte del día? */
  conTareasUHoras: boolean;
  /** ¿Algo de la fecha nació de una labor? */
  conLabor: boolean;
}

export interface ReglasDelComplemento {
  complemento: ComplementoAlMinimo;
  pisoDelJornal: boolean;
}

/** Uno de los dos complementos de la fecha. */
export interface ComplementoDelDia {
  /** Lo que corresponde pagar por la fecha, contando lo que otra planilla ya haya pagado. */
  debido: number;
  /** De lo debido, lo que se paga porque la empresa cortó el día. */
  perdido: number;
  /** Lo que la persona recibe en total por la fecha: el mayor entre lo ya pagado y lo debido. */
  efectivo: number;
  /** Lo que faltó y no se paga porque la empresa apagó el complemento. */
  sinPagar: number;
}

export interface ComplementosDelDia {
  minimo: ComplementoDelDia;
  jornal: ComplementoDelDia;
}

/** Lo de la fecha que un día completo valdría, por la parte que cuenta o que se perdió, redondeado una vez. */
const delDia = (completo: Fraccion | null, parte: Fraccion): number =>
  completo === null ? 0 : aEntero(por(completo, parte));

/** La parte del día que cortó la empresa: lo que cuenta sin haberse trabajado. */
const perdida = (dia: DiaPorCompletar): Fraccion => restar(dia.cuenta, dia.trabajada);

export const hayTiempoPerdido = (dia: DiaPorCompletar): boolean => esMenor(dia.trabajada, dia.cuenta);

function alMinimo(dia: DiaPorCompletar, reglas: ReglasDelComplemento, pagado: ComplementoPagado): ComplementoDelDia {
  const falta = Math.max(0, delDia(dia.minimo, dia.cuenta) - dia.ganado);
  const perdido = Math.min(falta, delDia(dia.minimo, perdida(dia)));
  const completa = reglas.complemento === 'todos' || (reglas.complemento === 'destajo_y_horas' && dia.conTareasUHoras);
  const debido = completa ? falta : perdido;
  const efectivo = Math.max(pagado.minimo, debido);
  return { debido, perdido, efectivo, sinPagar: Math.max(0, falta - efectivo) };
}

/**
 * El piso del jornal pactado, después del mínimo. Con el complemento al mínimo apagado y sin labores no se completa nada:
 * la planilla queda como estaba.
 */
function alJornal(
  dia: DiaPorCompletar,
  reglas: ReglasDelComplemento,
  datos: { pagado: ComplementoPagado; minimo: ComplementoDelDia },
): ComplementoDelDia {
  const { pagado, minimo } = datos;
  const ganado = dia.ganado - dia.aparte;
  const falta = dia.jornal === null ? 0 : Math.max(0, delDia(dia.jornal, dia.cuenta) - ganado - minimo.efectivo);
  const perdido = Math.min(falta, Math.max(0, delDia(dia.jornal, perdida(dia)) - minimo.perdido));
  const completa = reglas.pisoDelJornal && (reglas.complemento !== 'apagado' || dia.conLabor);
  const debido = completa ? falta : perdido;
  const efectivo = Math.max(pagado.jornal, debido);
  return { debido, perdido, efectivo, sinPagar: Math.max(0, falta - efectivo) };
}

/**
 * Lo que falta para que el día llegue al salario mínimo y al jornal pactado. El tiempo que cortó la empresa se debe aunque
 * los complementos estén apagados (CT art. 61 g). Nunca descuenta: lo ya pagado de más se queda.
 */
export function complementosDelDia(
  dia: DiaPorCompletar,
  reglas: ReglasDelComplemento,
  pagado: ComplementoPagado,
): ComplementosDelDia {
  const minimo = alMinimo(dia, reglas, pagado);
  return { minimo, jornal: alJornal(dia, reglas, { pagado, minimo }) };
}
