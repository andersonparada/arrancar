import type { ReciboHistorico } from '../calculo/finiquito/tipos.js';
import { motivoSinRebaja, pagaSinMirarLosDias, type FormaDeSalario } from '../calculo/rebaja-por-goce.js';
import type { PagoDeVacaciones } from '../datos-de-novedad.js';
import {
  GoceEnDiasPagados,
  GoceInvalido,
  GocePartido,
  GoceEnOrdinariaCalculada,
  GoceEnSueldoPagado,
  GoceSeCruza,
  GoceSinComplementoDeComision,
  GoceSinPromedioDeComision,
  GoceSinRebaja,
  GoceSinSueldoPagado,
  GoceTrasFiniquito,
} from '../errores-de-vacaciones.js';
import { periodoQueContiene, sumarDias, type CalendarioDelGrupo } from '../periodos-de-planilla.js';

/** Lo que una ordinaria o una complementaria ya hizo con los días de un goce. */
export interface PlanillaDelGoce {
  numero: number;
  estado: string;
  /** ¿Su recibo abarca alguno de los días? */
  cubre: boolean;
  /** Los descansos que pagó con un séptimo. */
  descansos: readonly string[];
  /** El primer día de las semanas en que pagó un asueto. */
  semanasDeAsueto: readonly string[];
  /** Las formas en que su condición pagó, en los días que abarca, lo que baja con el goce. */
  salarios: readonly FormaDeSalario[];
}

/** Un salario o bonificación voluntaria de una condición que rige en algún día del goce, con el calendario de su grupo. */
export interface SalarioDeLaCondicion extends FormaDeSalario, CalendarioDelGrupo {
  concepto: string;
  /** Desde y hasta cuándo rige la condición. */
  desde: string;
  hasta: string | null;
}

const EN_OBSERVACIONES = { campo: 'observaciones' };

export interface DatosParaRegistrarElGoce {
  pago: PagoDeVacaciones;
  /** Lo que baja con el goce (`bajaConElGoce`) de las condiciones que rigen en sus días. */
  salarios: readonly SalarioDeLaCondicion[];
  /** Las planillas calculadas o aprobadas que ya tienen recibo de la persona en esos días o ya los pagaron. */
  ordinarias: readonly PlanillaDelGoce[];
  /** Los asuetos que caen entre los días del goce. */
  asuetos: readonly string[];
  /** La relación que cubre el primer día ya tiene un finiquito aprobado o pagado. */
  finiquitado: boolean;
  complementoDeComision?: boolean;
  sinPromedioDeComision?: boolean;
  cruces: readonly { fecha: string; tipo: string }[];
  tipoDePago: string | undefined;
  /** Los recibos aprobados de la persona: cubren los días cuyo sueldo ya se pagó. */
  recibos: readonly ReciboHistorico[];
  fechas: readonly string[];
  parte: number;
  gocePartido: 'pedir_motivo' | 'impedir_tercera';
  observaciones: string | null;
  sabadoNoSeTrabaja: boolean;
}

function exigirSueldoPagado({ tipoDePago, recibos, fechas }: DatosParaRegistrarElGoce): void {
  const pagada = (fecha: string) => recibos.some(({ desde, hasta }) => desde <= fecha && fecha <= hasta);
  if (tipoDePago !== 'sueldo' || !fechas.every(pagada)) throw new GoceSinSueldoPagado();
}

/** El goce son dos partes como máximo (CT art. 136): la segunda pide motivo y la empresa decide si admite una tercera. */
function exigirParte({ parte, gocePartido, observaciones }: DatosParaRegistrarElGoce): void {
  if (parte > 2 && gocePartido === 'impedir_tercera') {
    throw new GocePartido('El goce de un año se parte en dos como máximo (CT art. 136).');
  }
  if (parte > 1 && !observaciones) {
    const mensaje = 'Es un goce partido (CT art. 136): escriba el motivo en observaciones.';
    throw new GocePartido(mensaje, 'observaciones');
  }
}

/** El primer salario y período de planilla de esos días que no se pueden rebajar, con el porqué. */
function exigirSalarioRebajable({ salarios, fechas }: DatosParaRegistrarElGoce): void {
  for (const salario of salarios) {
    for (const fecha of fechas) {
      if (fecha < salario.desde || (salario.hasta !== null && fecha > salario.hasta)) continue;
      const periodo = periodoQueContiene(salario, fecha);
      const motivo = motivoSinRebaja(salario, periodo);
      if (motivo !== null) throw new GoceSinRebaja({ concepto: salario.concepto, motivo, periodo });
    }
  }
}

/** ¿La planilla ya pagó algo de esos días que el goce volvería a pagar? Lo que no baja con los días, completo. */
function pagoDiasDelGoce(planilla: PlanillaDelGoce, { fechas, asuetos }: DatosParaRegistrarElGoce): boolean {
  const { descansos, semanasDeAsueto, salarios } = planilla;
  const enLaSemana = (asueto: string) =>
    semanasDeAsueto.some((inicio) => inicio <= asueto && asueto <= sumarDias(inicio, 6));
  return (
    (planilla.cubre && salarios.some(pagaSinMirarLosDias)) ||
    descansos.some((dia) => fechas.includes(dia)) ||
    asuetos.some(enLaSemana)
  );
}

/**
 * La ordinaria salta por sí sola los días de un goce que se paga aparte: lo que ya calculó sin saberlo se pagaría dos
 * veces. Calculada, vuelve a borrador; aprobada, a sueldo fijo solo cabe «con su sueldo» y a quien cobra solo comisión,
 * anularla: ya pagó esos días con el complemento al mínimo y el asueto, y no admite «con su sueldo».
 * @throws GoceSinRebaja, GoceEnOrdinariaCalculada, GoceEnSueldoPagado o GoceEnDiasPagados
 */
function exigirSinPagarDosVeces(datos: DatosParaRegistrarElGoce): void {
  const { pago, ordinarias, tipoDePago } = datos;
  if (pago === 'con_su_sueldo') return;
  exigirSalarioRebajable(datos);
  const delPeriodo = ordinarias.filter(({ cubre }) => cubre);
  const calculada = delPeriodo.find(({ estado }) => estado === 'calculada');
  if (calculada) throw new GoceEnOrdinariaCalculada(calculada.numero);
  const [pagada] = delPeriodo;
  if (pagada && tipoDePago === 'sueldo') throw new GoceEnSueldoPagado(pagada.numero);
  if (pagada && tipoDePago === 'comision') throw new GoceEnDiasPagados(pagada.numero);
  const repetida = ordinarias.find((planilla) => pagoDiasDelGoce(planilla, datos));
  if (repetida) throw new GoceEnDiasPagados(repetida.numero);
}

/**
 * Lo que las comisiones piden (DET-5B): con solo su sueldo faltaría el complemento, y a solo comisión sin historia no se
 * le puede sacar un promedio; el salario mínimo no lo sustituye.
 * @throws GoceSinComplementoDeComision o GoceSinPromedioDeComision
 */
function exigirPromedioDeLaComision({ pago, complementoDeComision, sinPromedioDeComision }: DatosParaRegistrarElGoce) {
  if (pago === 'con_su_sueldo') {
    if (complementoDeComision === true) throw new GoceSinComplementoDeComision();
    return;
  }
  if (sinPromedioDeComision === true) throw new GoceSinPromedioDeComision();
}

/** @throws GoceTrasFiniquito, GoceSeCruza, GoceSinSueldoPagado, GocePartido o GoceInvalido. */
export function exigirGoceRegistrable(datos: DatosParaRegistrarElGoce): void {
  if (datos.finiquitado) throw new GoceTrasFiniquito();
  const [cruce] = datos.cruces;
  if (cruce) throw new GoceSeCruza(cruce);
  if (datos.pago === 'con_su_sueldo') exigirSueldoPagado(datos);
  exigirSinPagarDosVeces(datos);
  exigirPromedioDeLaComision(datos);
  // «Ya pagado» deja a la persona sin pago en Arrancar: hay que decir cuándo se le pagó.
  if (datos.pago === 'ya_pagado' && !datos.observaciones) {
    throw new GoceInvalido('Escriba en observaciones cuándo y con qué se pagaron esas vacaciones.', EN_OBSERVACIONES);
  }
  exigirParte(datos);
  if (datos.sabadoNoSeTrabaja && !datos.observaciones) {
    throw new GoceInvalido('Escriba en observaciones por qué no trabaja el sábado.', EN_OBSERVACIONES);
  }
}
