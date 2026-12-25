import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  CLASE_EN_DESCANSO,
  FORMA_DE_CALCULO_POR_CLASE,
  type ClaseDeNovedad,
  type DatosDeNovedad,
} from './datos-de-novedad.js';
import type { FormaDeCalculo } from './datos-de-concepto.js';
import type { Jornada } from './datos-de-puesto.js';
import { ConceptoNoSirveParaLaNovedad, NovedadInvalida } from './errores-de-novedad.js';
import { esFechaIso } from './fecha-iso.js';

/** Lo que limita una novedad ese día: el período, la jornada de la persona y lo que ya se registró (en centésimas). */
export interface LimitesDeNovedad {
  /** Días del período de la planilla; 31 si la novedad se registra sin planilla. */
  diasDelPeriodo: number;
  /** `jornada_total_max_horas` (CT art. 122) en centésimas de hora. */
  jornadaTotalMaxima: number;
  /** Horas ordinarias de la jornada de la persona ese día, en centésimas. */
  horasOrdinarias: number;
  /** Lo ya registrado de la misma persona y fecha, vigente, en centésimas de día y de hora. */
  diasRegistrados: number;
  horasRegistradas: number;
  /** Las horas con recargo ya registradas ese día, en centésimas. */
  horasEnDescanso: number;
  /** Centésimas de día común que caben junto a horas con recargo: medio en un medio asueto; ninguno en los demás. */
  diasQueAdmiteElDescanso: number;
}

/** El concepto elegido para una novedad. */
export interface ConceptoDeNovedad {
  formaDeCalculo: FormaDeCalculo;
  tipo: string;
  activo: boolean;
  naturaleza?: string;
  claveDeSistema?: string | null;
}

export const CONCEPTO_EN_DESCANSO = 'trabajo_en_descanso_o_asueto';
const CENTESIMAS_DE_DIA = 100;
const DE_SOLO_EL_SISTEMA: ReadonlySet<string> = new Set(['condonacion_de_deuda', 'reintegro_de_descuento']);
const MEDIO_DIA = 50;
const FORMA_DE_NUMERO = /^\d{1,8}(\.\d{1,2})?$/;
const FORMA_DE_MONTO = /^\d{1,12}(\.\d{1,2})?$/;
const MAXIMO_DE_OBSERVACIONES = 300;

/** Horas ordinarias de la jornada de un día (centésimas): diurna 8, mixta 7, nocturna 6; la parcial, sus horas semanales entre 6 días. */
export function horasOrdinariasDelDia(jornada: Jornada, horasSemanales: string | null): number {
  if (jornada === 'parcial') return Math.round(aCentavos(horasSemanales ?? '0') / 6);
  return { diurna: 800, mixta: 700, nocturna: 600 }[jornada];
}

/** La cantidad en centésimas. @throws NovedadInvalida si no es un número positivo con hasta dos decimales. */
function centesimas(texto: string | null, campo: string): number {
  if (texto === null || !FORMA_DE_NUMERO.test(texto.trim())) {
    throw new NovedadInvalida(`Escriba "${campo}" como un número positivo con hasta dos decimales.`);
  }
  const valor = aCentavos(texto);
  if (valor <= 0) throw new NovedadInvalida(`"${campo}" debe ser mayor que cero.`);
  return valor;
}

/** Los días van en medios días y no pasan del tope; `dias` además no pasa de un día por persona y fecha. */
function validarDias(datos: DatosDeNovedad, limites: LimitesDeNovedad): number {
  const cantidad = centesimas(datos.cantidad, 'Cantidad');
  if (cantidad % MEDIO_DIA !== 0) throw new NovedadInvalida('Los días se registran en días o medios días.');
  if (datos.clase === 'ausencia') {
    if (cantidad > limites.diasDelPeriodo * CENTESIMAS_DE_DIA) {
      throw new NovedadInvalida('Las ausencias no pueden pasar de los días del período.');
    }
  } else if (limites.horasEnDescanso > 0 && limites.diasRegistrados + cantidad > limites.diasQueAdmiteElDescanso) {
    throw new NovedadInvalida(
      'Ese día ya tiene horas con recargo: con un día común se pagaría dos veces. Anule esas horas o, si su planilla ya se aprobó, pague lo que falte como un monto.',
    );
  } else if (limites.diasRegistrados + cantidad > CENTESIMAS_DE_DIA) {
    throw new NovedadInvalida(
      'Una persona no trabaja más de un día en la misma fecha. Si trabajó más tiempo, anótelo como horas extra.',
    );
  }
  return cantidad;
}

/** Centésimas de hora ordinaria ya cubiertas: con horas con recargo, solo la mañana de un medio asueto. */
function horasOrdinariasDeLaFecha(limites: LimitesDeNovedad): number {
  if (limites.horasEnDescanso === 0) return limites.horasOrdinarias;
  const comunes = Math.min(limites.diasRegistrados, limites.diasQueAdmiteElDescanso);
  return Math.round((limites.horasOrdinarias * comunes) / CENTESIMAS_DE_DIA);
}

/** @throws NovedadInvalida si lo trabajado ese día pasa de la jornada total máxima (S14, CT art. 122). */
function exigirTopeDeHoras(trabajadas: number, maxima: number, conQue: string): void {
  if (trabajadas > maxima) {
    throw new NovedadInvalida(`Las horas de ese día${conQue} no pueden pasar de ${deCentavos(maxima)} (CT art. 122).`);
  }
}

/** Las horas extra, con las ordinarias de la jornada y las que ya tienen recargo, no pasan del tope legal. */
function validarHoras(datos: DatosDeNovedad, limites: LimitesDeNovedad): number {
  const cantidad = centesimas(datos.cantidad, 'Horas');
  const yaTrabajadas = horasOrdinariasDeLaFecha(limites) + limites.horasRegistradas + limites.horasEnDescanso;
  exigirTopeDeHoras(yaTrabajadas + cantidad, limites.jornadaTotalMaxima, ', con las de la jornada,');
  return cantidad;
}

/**
 * En descanso o asueto el día ya está pagado: las horas trabajadas no pasan del tope de la jornada total, y no conviven con
 * un día común en la misma fecha (salvo la mañana de un medio asueto).
 */
function validarHorasEnDescanso(datos: DatosDeNovedad, limites: LimitesDeNovedad): number {
  const cantidad = centesimas(datos.cantidad, 'Horas');
  if (limites.diasRegistrados > limites.diasQueAdmiteElDescanso) {
    throw new NovedadInvalida(
      'Esa fecha ya tiene anotado un día común y se pagaría dos veces. Anule ese día y anote las horas o, si su planilla ya se aprobó, pague la diferencia como un monto.',
    );
  }
  const comunes = Math.round((limites.horasOrdinarias * limites.diasRegistrados) / CENTESIMAS_DE_DIA);
  const yaTrabajadas = comunes + limites.horasRegistradas + limites.horasEnDescanso;
  exigirTopeDeHoras(yaTrabajadas + cantidad, limites.jornadaTotalMaxima, '');
  return cantidad;
}

/** La cantidad o el monto de la novedad, normalizados a dos decimales. */
function cantidadYMonto(
  datos: DatosDeNovedad,
  limites: LimitesDeNovedad,
): { cantidad: string | null; monto: string | null } {
  if (datos.clase === 'monto') {
    if (datos.cantidad !== null) throw new NovedadInvalida('Un monto único no lleva cantidad.');
    if (datos.monto === null || !FORMA_DE_MONTO.test(datos.monto.trim()) || aCentavos(datos.monto) <= 0) {
      throw new NovedadInvalida('Escriba el monto como un número positivo con hasta dos decimales.');
    }
    return { cantidad: null, monto: deCentavos(aCentavos(datos.monto)) };
  }
  if (datos.monto !== null) throw new NovedadInvalida('Solo la clase "monto" lleva un monto.');
  const porClase: Record<Exclude<ClaseDeNovedad, 'monto'>, () => number> = {
    ausencia: () => validarDias(datos, limites),
    dias: () => validarDias(datos, limites),
    horas: () => validarHoras(datos, limites),
    unidades: () => centesimas(datos.cantidad, 'Unidades'),
    horas_en_descanso_o_asueto: () => validarHorasEnDescanso(datos, limites),
    horas_ordinarias: () => {
      throw new NovedadInvalida('Las horas ordinarias solo se anotan en El día de la cuadrilla.');
    },
  };
  return { cantidad: deCentavos(porClase[datos.clase]()), monto: null };
}

/**
 * Revisa una novedad y la devuelve con la cantidad o el monto normalizados (S14): el motivo y el concepto según la
 * clase, los días en medios días y de a lo sumo un día por fecha, las horas dentro de la jornada total máxima.
 * @throws NovedadInvalida si algo no cumple.
 */
export function validarNovedad(datos: DatosDeNovedad, limites: LimitesDeNovedad): DatosDeNovedad {
  if (!esFechaIso(datos.fecha)) throw new NovedadInvalida('Escriba la fecha de la novedad (AAAA-MM-DD).');
  if ((datos.clase === 'ausencia') !== (datos.motivoDeAusencia !== null)) {
    throw new NovedadInvalida('Solo las ausencias llevan motivo, y toda ausencia lo lleva.');
  }
  if ((datos.clase === 'ausencia') !== (datos.conceptoId === null)) {
    throw new NovedadInvalida('Toda novedad lleva su concepto, menos las ausencias.');
  }
  if ((datos.observaciones?.length ?? 0) > MAXIMO_DE_OBSERVACIONES) {
    throw new NovedadInvalida(`Las observaciones llevan hasta ${MAXIMO_DE_OBSERVACIONES} letras.`);
  }
  return { ...datos, periodoDePrestacion: datos.periodoDePrestacion ?? null, ...cantidadYMonto(datos, limites) };
}

/** Los conceptos que solo pone el sistema, o que solo nacen de El día de la cuadrilla. @throws ConceptoNoSirveParaLaNovedad */
function exigirConceptoQueSeEscribe(clase: ClaseDeNovedad, concepto: ConceptoDeNovedad): void {
  if (concepto.naturaleza !== undefined && DE_SOLO_EL_SISTEMA.has(concepto.naturaleza)) {
    throw new ConceptoNoSirveParaLaNovedad('Ese concepto lo pone Arrancar al condonar o reintegrar un descuento.');
  }
  if (clase === CLASE_EN_DESCANSO && concepto.claveDeSistema !== CONCEPTO_EN_DESCANSO) {
    throw new ConceptoNoSirveParaLaNovedad(
      'El trabajo en descanso o asueto se anota con el concepto «Trabajo en descanso o asueto».',
    );
  }
  if (clase === 'horas' && concepto.claveDeSistema === 'hora_ordinaria') {
    throw new ConceptoNoSirveParaLaNovedad(
      'Las horas ordinarias se anotan en El día de la cuadrilla. Para horas de más elija otro concepto.',
    );
  }
}

/**
 * El concepto debe ser un ingreso activo con la forma de cálculo de la clase: por día, por hora, por unidad o monto fijo.
 * @throws ConceptoNoSirveParaLaNovedad
 */
export function exigirConceptoDeLaClase(clase: ClaseDeNovedad, concepto: ConceptoDeNovedad): void {
  if (clase === 'ausencia') return;
  exigirConceptoQueSeEscribe(clase, concepto);
  const forma = FORMA_DE_CALCULO_POR_CLASE[clase];
  if (concepto.formaDeCalculo !== forma || concepto.tipo !== 'ingreso') {
    throw new ConceptoNoSirveParaLaNovedad(
      `Para esta novedad elija un concepto de ingreso con forma de cálculo "${forma}".`,
    );
  }
  if (!concepto.activo) throw new ConceptoNoSirveParaLaNovedad('El concepto está inactivo: reactívelo o elija otro.');
}

const MES_DEL_PERIODO = { aguinaldo: 12, bono_14: 7 } as const;

/**
 * Un monto con un concepto de aguinaldo o Bono 14 dice de qué período es (1 de diciembre o 1 de julio, según el concepto);
 * cualquier otra novedad no lo lleva.
 * @throws NovedadInvalida
 */
export function exigirPeriodoDeLaPrestacion(datos: DatosDeNovedad, concepto: ConceptoDeNovedad | null): void {
  const periodo = datos.periodoDePrestacion ?? null;
  const naturaleza = concepto?.naturaleza;
  if (naturaleza !== 'aguinaldo' && naturaleza !== 'bono_14') return sinPeriodo(periodo);
  const mes = MES_DEL_PERIODO[naturaleza];
  if (periodo === null || !esPrimeroDelMes(periodo, mes)) {
    const dia = mes === 12 ? '1 de diciembre' : '1 de julio';
    throw new NovedadInvalida(`Escriba el período que paga: el ${dia} de su año (AAAA-MM-01).`);
  }
}

/** Una novedad que no es de aguinaldo ni de Bono 14 no lleva período. */
function sinPeriodo(periodo: string | null): void {
  if (periodo !== null) throw new NovedadInvalida('Solo un pago de aguinaldo o de Bono 14 lleva el período que paga.');
}

/** ¿Es una fecha válida que cae en el día 1 del mes dado? */
function esPrimeroDelMes(fecha: string, mes: number): boolean {
  return esFechaIso(fecha) && fecha.slice(8, 10) === '01' && Number(fecha.slice(5, 7)) === mes;
}
