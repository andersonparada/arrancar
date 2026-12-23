import type { ComplementoAlMinimo } from './entrada.js';
import { aEntero, esMenor, por, restar, type Fraccion } from './fraccion.js';
import type { ComplementoPagado } from './ya-pagado.js';

/** Todo lo que se sabe de un día de una persona para completarlo (PL-DIA §4.4). Los montos, en centavos. */
export interface DiaPorCompletar {
  /** Salario ordinario de la fecha: días, horas ordinarias, tareas y lo que ya paga la condición; sin extras ni montos. */
  ganado: number;
  /** De lo ganado, lo que no rebaja el jornal: labores que se suman al día y montos fijos de la condición. */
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
  /** Lo que falta por pagar ahora: lo ya pagado de más en un complemento cubre al otro. */
  porPagar: number;
  /** De lo que falta por pagar, lo que es tiempo perdido. */
  perdidoPorPagar: number;
  /** Lo que faltó y no se paga porque la empresa apagó el complemento (el del jornal, además del mínimo). */
  sinPagar: number;
}

export interface ComplementosDelDia {
  minimo: ComplementoDelDia;
  jornal: ComplementoDelDia;
  /** Lo que la persona recibe en total por la fecha: el mayor entre lo ya pagado y lo debido, sumando los dos. */
  efectivo: number;
}

/** Lo que por ley o por contrato falta en una fecha, antes de restar lo ya pagado. */
interface Falta {
  falta: number;
  debido: number;
  perdido: number;
}

/** Lo de la fecha que un día completo valdría, por la parte que cuenta o que se perdió, redondeado una vez. */
const delDia = (completo: Fraccion | null, parte: Fraccion): number =>
  completo === null ? 0 : aEntero(por(completo, parte));

/** La parte del día que cortó la empresa: lo que cuenta sin haberse trabajado. */
const perdida = (dia: DiaPorCompletar): Fraccion => restar(dia.cuenta, dia.trabajada);

export const hayTiempoPerdido = (dia: DiaPorCompletar): boolean => esMenor(dia.trabajada, dia.cuenta);

function alMinimo(dia: DiaPorCompletar, reglas: ReglasDelComplemento): Falta {
  const falta = Math.max(0, delDia(dia.minimo, dia.cuenta) - dia.ganado);
  const perdido = Math.min(falta, delDia(dia.minimo, perdida(dia)));
  const completa = reglas.complemento === 'todos' || (reglas.complemento === 'destajo_y_horas' && dia.conTareasUHoras);
  return { falta, debido: completa ? falta : perdido, perdido };
}

/** Lo que falta para el jornal, sin contar ningún complemento. */
const faltaDelJornal = (dia: DiaPorCompletar): number =>
  dia.jornal === null ? 0 : Math.max(0, delDia(dia.jornal, dia.cuenta) - (dia.ganado - dia.aparte));

/**
 * El piso del jornal pactado, después del mínimo. Con el complemento al mínimo apagado y sin labores no se completa nada:
 * la planilla queda como estaba.
 */
function alJornal(dia: DiaPorCompletar, reglas: ReglasDelComplemento, minimo: Falta): Falta {
  const falta = Math.max(0, faltaDelJornal(dia) - minimo.debido);
  const perdido = Math.min(falta, Math.max(0, delDia(dia.jornal, perdida(dia)) - minimo.perdido));
  const completa = reglas.pisoDelJornal && (reglas.complemento !== 'apagado' || dia.conLabor);
  return { falta, debido: completa ? falta : perdido, perdido };
}

interface Pagado {
  monto: number;
  perdido: number;
}

/** De un complemento, lo que falta por pagar tras restar lo suyo ya pagado y lo que el otro se pagó de más. */
function porPagarDe(
  propio: { falta: Falta; pagado: Pagado },
  otro: { falta: Falta; pagado: Pagado },
): Pick<ComplementoDelDia, 'porPagar' | 'perdidoPorPagar'> {
  const sobra = Math.max(0, otro.pagado.monto - otro.falta.debido);
  const porPagar = Math.max(0, propio.falta.debido - propio.pagado.monto - sobra);
  const perdidoQueSobra = Math.max(0, otro.pagado.perdido - otro.falta.perdido);
  const perdido = Math.max(0, propio.falta.perdido - propio.pagado.perdido - perdidoQueSobra);
  return { porPagar, perdidoPorPagar: Math.min(porPagar, perdido) };
}

/**
 * Lo que falta para que el día llegue al salario mínimo y al jornal pactado. El tiempo que cortó la empresa se debe aunque
 * los complementos estén apagados (CT art. 61 g). Se compara con el total ya pagado en la fecha, por cualquiera de los dos
 * conceptos. Nunca descuenta: lo ya pagado de más se queda.
 */
export function complementosDelDia(
  dia: DiaPorCompletar,
  reglas: ReglasDelComplemento,
  pagado: ComplementoPagado,
): ComplementosDelDia {
  const faltaMinimo = alMinimo(dia, reglas);
  const minimo = { falta: faltaMinimo, pagado: { monto: pagado.minimo, perdido: pagado.perdidoMinimo } };
  const jornal = {
    falta: alJornal(dia, reglas, faltaMinimo),
    pagado: { monto: pagado.jornal, perdido: pagado.perdidoJornal },
  };
  const efectivo = Math.max(pagado.minimo + pagado.jornal, minimo.falta.debido + jornal.falta.debido);
  const sinPagarMinimo = Math.max(0, faltaMinimo.falta - efectivo);
  // Lo que ya se reporta como falta del mínimo no se repite como falta del jornal.
  const sinPagarJornal = Math.max(0, faltaDelJornal(dia) - efectivo - sinPagarMinimo);
  return {
    minimo: { ...faltaMinimo, ...porPagarDe(minimo, jornal), sinPagar: sinPagarMinimo },
    jornal: { ...jornal.falta, ...porPagarDe(jornal, minimo), sinPagar: sinPagarJornal },
    efectivo,
  };
}
