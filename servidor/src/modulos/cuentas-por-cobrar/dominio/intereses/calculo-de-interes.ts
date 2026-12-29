/**
 * El interés por mora de un cargo: simple, sobre el capital que falta, por días calendario entre 365 y redondeado por
 * tramo (mitad hacia arriba). Nunca sobre intereses y nunca más que el capital que lo generó (tope prudente, art. 1440
 * del Código Civil). Todo en centavos.
 */
import { diasEntre, sumarDias } from './fechas.js';

/**
 * Algo que baja el capital. Con `fecha`, desde el día siguiente (un abono). Sin ella, desde siempre: una nota de
 * crédito, una devolución o una retención con constancia no fueron nunca saldo pendiente.
 */
export interface Reduccion {
  fecha: string | null;
  centavos: number;
}

export interface CargoEnMora {
  capitalCentavos: number;
  vencimiento: string;
  diasDeGracia: number;
  /** Porcentaje anual con dos decimales, IVA incluido: 18 es 18 % anual. */
  tasaAnual: number;
  reducciones: readonly Reduccion[];
}

export interface TramoDeInteres {
  /** Primer y último día que se cuentan. */
  desde: string;
  hasta: string;
  dias: number;
  capitalCentavos: number;
  interesCentavos: number;
}

export interface InteresCalculado {
  /** Con el tope del capital ya aplicado. */
  interesCentavos: number;
  dias: number;
  /** El capital que falta en la fecha de corte. */
  capitalPendienteCentavos: number;
  /** Primer día con interés; `null` si todavía no corre. */
  desde: string | null;
  tramos: TramoDeInteres[];
  topado: boolean;
}

const DIVISOR = 365n * 10_000n;

/** `capital × tasa × días / 365`, redondeado al centavo con la mitad hacia arriba (en enteros, sin `float`). */
export function interesDeUnTramo(capitalCentavos: number, tasaAnual: number, dias: number): number {
  if (capitalCentavos <= 0 || dias <= 0) return 0;
  const numerador = BigInt(capitalCentavos) * BigInt(Math.round(tasaAnual * 100)) * BigInt(dias);
  return Number((2n * numerador + DIVISOR) / (2n * DIVISOR));
}

const suma = (reducciones: readonly Reduccion[]): number => reducciones.reduce((total, r) => total + r.centavos, 0);

/** El capital que falta al terminar el día `fecha`. */
function capitalAl(cargo: CargoEnMora, fecha: string): number {
  const vigentes = cargo.reducciones.filter((r) => r.fecha === null || r.fecha <= fecha);
  return Math.max(0, cargo.capitalCentavos - suma(vigentes));
}

/** Los días en que el capital cambia después de empezar la mora: cada uno cierra un tramo. */
function cortes(cargo: CargoEnMora, ultimoSinInteres: string, hasta: string): string[] {
  const fechas = cargo.reducciones
    .map((r) => r.fecha)
    .filter((fecha): fecha is string => fecha !== null && fecha > ultimoSinInteres && fecha < hasta);
  return [...new Set(fechas)].sort().concat(hasta);
}

function tramosDe(cargo: CargoEnMora, hasta: string): TramoDeInteres[] {
  let anterior = sumarDias(cargo.vencimiento, cargo.diasDeGracia);
  if (hasta <= anterior) return [];
  const tramos: TramoDeInteres[] = [];
  for (const corte of cortes(cargo, anterior, hasta)) {
    const dias = diasEntre(anterior, corte);
    const capitalCentavos = capitalAl(cargo, anterior);
    const interesCentavos = interesDeUnTramo(capitalCentavos, cargo.tasaAnual, dias);
    if (capitalCentavos > 0) {
      tramos.push({ desde: sumarDias(anterior, 1), hasta: corte, dias, capitalCentavos, interesCentavos });
    }
    anterior = corte;
  }
  return tramos;
}

export function calcularInteres(cargo: CargoEnMora, hasta: string): InteresCalculado {
  const tramos = tramosDe(cargo, hasta);
  const corrido = tramos.reduce((total, tramo) => total + tramo.interesCentavos, 0);
  return {
    interesCentavos: Math.min(corrido, cargo.capitalCentavos),
    dias: tramos.reduce((total, tramo) => total + tramo.dias, 0),
    capitalPendienteCentavos: capitalAl(cargo, hasta),
    desde: tramos[0]?.desde ?? null,
    tramos,
    topado: corrido > cargo.capitalCentavos,
  };
}

/** El interés de varias partes, cada una con su vencimiento, su tasa y su tope; los días son los de la más atrasada. */
export function calcularInteresDePartes(partes: readonly CargoEnMora[], hasta: string): InteresCalculado {
  const calculos = partes.map((parte) => calcularInteres(parte, hasta));
  const suma = (campo: 'interesCentavos' | 'capitalPendienteCentavos'): number =>
    calculos.reduce((total, c) => total + c[campo], 0);
  return {
    interesCentavos: suma('interesCentavos'),
    dias: Math.max(0, ...calculos.map((c) => c.dias)),
    capitalPendienteCentavos: suma('capitalPendienteCentavos'),
    desde: calculos.flatMap((c) => c.desde ?? []).sort()[0] ?? null,
    tramos: calculos.flatMap((c) => c.tramos),
    topado: calculos.some((c) => c.topado),
  };
}
