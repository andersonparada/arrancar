import { aEntero, entre, esCero, esMenor, fraccion, mayor, por, type Fraccion } from '../calculo/fraccion.js';
import {
  devengadoEnLaVentana,
  salarioDiario,
  ventanaDeVacaciones,
  ventanaNominalDeVacaciones,
  type SalarioDiario,
} from '../calculo/finiquito/salario-de-vacaciones.js';
import { avisosDeComisionDeLaVentana } from '../calculo/finiquito/comisiones-de-la-ventana.js';
import { salarioOrdinarioMensual } from '../calculo/finiquito/salario-ordinario-mensual.js';
import type { EntradaDeFiniquito } from '../calculo/finiquito/tipos.js';
import type { AvisoDeRecibo } from '../calculo/salida.js';
import type { Periodo } from '../periodos-de-planilla.js';

const DIAS_DEL_MES = 30;

/** Un día calendario del goce con el mínimo diario que regía ese día (`null` sin cifra o sin departamento). */
export interface FechaDelGoce {
  fecha: string;
  piso: Fraccion | null;
}

export interface TramoDelGoce extends Periodo {
  dias: number;
  /** El salario de un día, en centavos y sin redondear. */
  diario: Fraccion;
  subidoAlMinimo: boolean;
}

export interface DiarioDelGoce {
  /** La ventana del art. 134: 3 o 12 meses hasta el día anterior al último aniversario (o antes de salir). */
  ventana: Periodo;
  tramos: TramoDelGoce[];
  /** Lo que se paga por las vacaciones, en centavos (cada tramo redondeado al centavo). */
  total: number;
  metodo: SalarioDiario['metodo'];
  /** El salario de un día con lo pactado hoy; `null` si no hay tarifa ni recibos. */
  vigente: Fraccion | null;
  /** La ventana no tiene recibos ni saldo inicial: vale el último salario ordinario. */
  sinHistorial: boolean;
  /** Lo que hay que revisar de la historia de quien gana comisión (DET-5B). */
  avisosDeComision: AvisoDeRecibo[];
  /**
   * Hay comisiones u horas extra en la ventana y el promedio pasa de lo pactado: a quien goza «con su sueldo» se le debe
   * el complemento (CT art. 134).
   */
  elPromedioSuperaElSueldo: boolean;
}

export interface PedidoDeDiario {
  /** La entrada del finiquito cortada en el día que cierra la ventana, con el salario de la fecha del goce. */
  entrada: EntradaDeFiniquito;
  fechas: readonly FechaDelGoce[];
  /** `planilla.vacaciones.diario_tras_aumento`: sin sueldo fijo, el mayor entre el promedio y lo pactado hoy. */
  conElMayor: boolean;
}

interface Contexto {
  entrada: EntradaDeFiniquito;
  ventana: Periodo;
  vigente: Fraccion | null;
  sinHistorial: boolean;
  conElMayor: boolean;
}

/** El diario de un día: el de las vacaciones del finiquito con el mínimo de esa fecha. */
function diarioDe(piso: Fraccion | null, contexto: Contexto): SalarioDiario {
  const { entrada, ventana, vigente, sinHistorial } = contexto;
  const calculado = salarioDiario({ ...entrada, ...(piso && { pisoDeVacaciones: piso }) }, ventana);
  const usaElVigente = sinHistorial || (contexto.conElMayor && entrada.salarioMensualVigente === null);
  if (!usaElVigente || vigente === null) return calculado;
  return { ...calculado, elegido: mayor(calculado.elegido, vigente) };
}

const mismoDiario = (a: Fraccion, b: Fraccion): boolean => !esMenor(a, b) && !esMenor(b, a);

/** Los días seguidos con el mismo diario forman un tramo (un goce que cruza el 1 de enero puede tener dos). */
function enTramos(fechas: readonly FechaDelGoce[], contexto: Contexto): TramoDelGoce[] {
  const tramos: TramoDelGoce[] = [];
  for (const { fecha, piso } of fechas) {
    const { elegido: diario, subidoAlMinimo = false } = diarioDe(piso, contexto);
    const anterior = tramos.at(-1);
    if (anterior && mismoDiario(anterior.diario, diario)) {
      anterior.hasta = fecha;
      anterior.dias += 1;
    } else tramos.push({ desde: fecha, hasta: fecha, dias: 1, diario, subidoAlMinimo });
  }
  return tramos;
}

function contextoDe({ entrada, conElMayor }: PedidoDeDiario): Contexto {
  const ventana = ventanaDeVacaciones(entrada);
  const diario = entre(salarioOrdinarioMensual(entrada), fraccion(DIAS_DEL_MES));
  const sinHistorial = esCero(devengadoEnLaVentana(entrada, ventana));
  return { entrada, ventana, vigente: esCero(diario) ? null : diario, sinHistorial, conElMayor };
}

/** ¿Ganó comisión u horas extra en la ventana y el promedio de algún día pasa de su sueldo? */
function superaElSueldo(tramos: readonly TramoDelGoce[], { entrada, ventana, vigente }: Contexto): boolean {
  const enLaVentana = entrada.historial
    .filter(({ desde, hasta }) => hasta >= ventana.desde && desde <= ventana.hasta)
    // Lo extraordinario está en la base de vacaciones y no en la ordinaria; lo gozado, al revés.
    .some(({ comision = 0, gozado = 0, baseVacaciones, baseOrdinaria }) =>
      comision > 0 ? true : baseVacaciones + gozado > baseOrdinaria,
    );
  return enLaVentana && vigente !== null && tramos.some(({ diario }) => esMenor(vigente, diario));
}

/** El pago de un goce (CT art. 134): el diario de la ventana del aniversario por sus días calendario. */
export function diarioDelGoce(pedido: PedidoDeDiario): DiarioDelGoce {
  const contexto = contextoDe(pedido);
  const tramos = enTramos(pedido.fechas, contexto);
  const total = tramos.reduce((suma, { diario, dias }) => suma + aEntero(por(diario, fraccion(dias))), 0);
  return {
    ventana: contexto.ventana,
    tramos,
    total,
    metodo: diarioDe(pedido.fechas[0]?.piso ?? null, contexto).metodo,
    vigente: contexto.vigente,
    sinHistorial: contexto.sinHistorial,
    avisosDeComision: avisosDeComisionDeLaVentana(contexto.entrada, ventanaNominalDeVacaciones(contexto.entrada)),
    elPromedioSuperaElSueldo: superaElSueldo(tramos, contexto),
  };
}
