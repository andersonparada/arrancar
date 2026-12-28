import type { ReciboHistorico } from '../calculo/finiquito/tipos.js';
import type { PagoDeVacaciones } from '../datos-de-novedad.js';
import {
  GoceInvalido,
  GocePartido,
  GoceEnOrdinariaCalculada,
  GoceEnSueldoPagado,
  GoceSeCruza,
  GoceSinSueldoPagado,
  GoceTrasFiniquito,
} from '../errores-de-vacaciones.js';

export interface DatosParaRegistrarElGoce {
  pago: PagoDeVacaciones;
  /** Las ordinarias calculadas o aprobadas que ya tienen recibo de la persona en esos días. */
  ordinarias: readonly { numero: number; estado: string }[];
  /** La relación que cubre el primer día ya tiene un finiquito aprobado o pagado. */
  finiquitado: boolean;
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
    throw new GocePartido('Es un goce partido (CT art. 136): escriba el motivo en observaciones.');
  }
}

/**
 * La ordinaria salta por sí sola los días de un goce que se paga aparte: lo que ya calculó sin saberlo se pagaría dos
 * veces. Calculada, vuelve a borrador; aprobada, a sueldo fijo solo cabe «con su sueldo».
 * @throws GoceEnOrdinariaCalculada o GoceEnSueldoPagado
 */
function exigirSinPagarDosVeces({ pago, ordinarias, tipoDePago }: DatosParaRegistrarElGoce): void {
  if (pago === 'con_su_sueldo') return;
  const calculada = ordinarias.find(({ estado }) => estado === 'calculada');
  if (calculada) throw new GoceEnOrdinariaCalculada(calculada.numero);
  const [pagada] = ordinarias;
  if (pagada && tipoDePago === 'sueldo') throw new GoceEnSueldoPagado(pagada.numero);
}

/** @throws GoceTrasFiniquito, GoceSeCruza, GoceSinSueldoPagado, GocePartido o GoceInvalido. */
export function exigirGoceRegistrable(datos: DatosParaRegistrarElGoce): void {
  if (datos.finiquitado) throw new GoceTrasFiniquito();
  const [cruce] = datos.cruces;
  if (cruce) throw new GoceSeCruza(cruce);
  if (datos.pago === 'con_su_sueldo') exigirSueldoPagado(datos);
  exigirSinPagarDosVeces(datos);
  // «Ya pagado» deja a la persona sin pago en Arrancar: hay que decir cuándo se le pagó.
  if (datos.pago === 'ya_pagado' && !datos.observaciones) {
    throw new GoceInvalido('Escriba en observaciones cuándo y con qué se pagaron esas vacaciones.');
  }
  exigirParte(datos);
  if (datos.sabadoNoSeTrabaja && !datos.observaciones) {
    throw new GoceInvalido('Escriba en observaciones por qué no trabaja el sábado.');
  }
}
