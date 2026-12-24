import type { OrdenParaMedir } from '../orden-para-medir.js';
import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo, ReglasDeEmbargo } from '../entrada.js';
import type { AvisoDeRecibo, LineaCalculada } from '../salida.js';

/** Las reglas de la empresa para los descuentos del finiquito (`planilla.finiquito.*`, §23.5). */
export interface PoliticaDeDescuentosDelFiniquito {
  /** `descontar`: el saldo completo de anticipos y deudas con el patrono, después de los embargos; `conservar`: queda vigente. */
  saldoDeAnticipos: 'descontar' | 'conservar';
  /** El anticipo puede tomar el aguinaldo y el Bono 14: solo con `con_autorizacion` y la autorización escrita guardada. */
  anticipoContraAguinaldoYBono14: boolean;
  /** Porcentaje (en texto, hasta cuatro decimales) de lo salarial que toman los préstamos y voluntarios; `null`, el de ley. */
  limiteDeVoluntariosPct: string | null;
}

/** Lo que el finiquito de una persona necesita para medir sus descuentos programados (§23.5). Dinero en centavos. */
export interface DatosDeDescuentosDelFiniquito {
  /** Los descuentos vigentes de la persona, con su saldo y lo descontado en el mes de la fecha de fin. */
  descuentos: readonly DescuentoDeCalculo[];
  /** Las órdenes de embargo que cuentan al medir lo que está en disputa (§43.5). */
  ordenesDeEmbargo?: readonly OrdenParaMedir[];
  fechaDeFin: string;
  /** La fecha de cada novedad de monto, por su id: con ella hace fila un descuento sin descuento programado. */
  fechaDeNovedad?: ReadonlyMap<string, string>;
  /**
   * Hasta qué día cuenta lo notificado: el día del cálculo (o la fecha de fin, si es posterior). Un embargo notificado
   * después de la fecha de fin pero antes de aprobar el finiquito se retiene: es un crédito embargado (CPCyM, §37.10).
   */
  fechaDelCalculo?: string;
  conceptoPorId: ReadonlyMap<string, ConceptoDeCalculo>;
  parametros: ContextoDeEmbargos['entrada']['parametros'];
  reglas: ReglasDeEmbargo;
  /** El salario mínimo diario de la actividad y la circunscripción; nulo si no se sabe (no se adivina). */
  minimoDiario: number | null;
  /** Con su salario diario equivalente: «gana el mínimo o menos» (CT art. 96 a). */
  noSuperaElMinimo: boolean;
  /** Falso cuando no se pudo comparar su salario con el mínimo (por hora o a destajo sin datos): rige §31.1, se retiene y se avisa. */
  salarioComparable?: boolean;
  /** La unidad del salario de la última condición: respaldo para llevar a días las líneas de salario del piso. */
  unidadDelSalario?: string | null;
  /** La jornada de la última condición; sin ella el piso supone 8 horas y avisa. */
  jornada?: string;
  /** Los días de salario que paga el finiquito: con ellos se mide el destajo o el monto fijo en el piso. */
  diasDeSalario?: string | null;
  politica: PoliticaDeDescuentosDelFiniquito;
}

/** Las líneas del recibo con los descuentos aplicados y los avisos que dejaron los embargos y las deudas. */
export interface ResultadoDeDescuentosDelFiniquito {
  lineas: LineaCalculada[];
  avisos: AvisoDeRecibo[];
}
