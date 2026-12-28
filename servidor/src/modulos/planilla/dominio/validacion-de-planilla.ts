import { finDelPeriodoDeLaPrestacion } from './calculo/finiquito/fechas.js';
import { esDePrestacionAnual, TIPOS_DE_PLANILLA_ACTIVOS, type DatosDePlanilla } from './datos-de-planilla.js';
import { PlanillaInvalida } from './errores-de-planilla.js';
import { esFechaIso } from './fecha-iso.js';
import { diasDelPeriodo, primerDiaDelMes } from './periodos-de-planilla.js';

const MAXIMO_DE_DIAS_DEL_PERIODO = 31;

/** Las vacaciones se pagan y se devengan el mismo día, y su rango de primeros días cae en un solo mes. */
function validarDeVacaciones({ desde, hasta, fechaDePago, fechaDeDevengo }: DatosDePlanilla): void {
  if (primerDiaDelMes(desde) !== primerDiaDelMes(hasta)) {
    throw new PlanillaInvalida('Los primeros días de goce de una planilla de vacaciones van en un mismo mes.');
  }
  if (fechaDeDevengo !== fechaDePago) {
    throw new PlanillaInvalida('En una planilla de vacaciones la fecha de devengo es la de pago.');
  }
}

/**
 * La especial de una prestación va con el período que paga y en un solo día (devengo = pago). El Bono 14 se paga con el
 * período ya cerrado: antes es un anticipo que se anota a mano (PL-20).
 */
function validarDePrestacion(datos: DatosDePlanilla): void {
  const periodo = periodoValidoDe(datos);
  const { desde, hasta, fechaDePago, fechaDeDevengo } = datos;
  if ([desde, hasta, fechaDeDevengo].some((fecha) => fecha !== fechaDePago)) {
    throw new PlanillaInvalida('En una planilla de Bono 14 o aguinaldo todas las fechas son la de pago.');
  }
  if (fechaDePago <= finDelPeriodoDeLaPrestacion(periodo)) {
    throw new PlanillaInvalida(
      'El Bono 14 se paga con esta planilla desde el 1 de julio; antes, anote el anticipo a mano.',
    );
  }
}

/** El primer día del período: 1 de julio en el Bono 14 y 1 de diciembre en el aguinaldo. @throws PlanillaInvalida */
function periodoValidoDe({ tipo, periodoDePrestacion: periodo }: DatosDePlanilla): string {
  if (!periodo || !esFechaIso(periodo) || !periodo.endsWith(tipo === 'bono_14' ? '-07-01' : '-12-01')) {
    throw new PlanillaInvalida('Indique el período que paga la planilla (1 de julio en el Bono 14).');
  }
  return periodo;
}

/** Revisa fechas reales, el largo del período, el mes de IGSS y la coherencia entre tipo y planilla que complementa. */
export function validarDatosDePlanilla(datos: DatosDePlanilla): void {
  const fechas = [datos.desde, datos.hasta, datos.fechaDePago, datos.fechaDeDevengo, datos.mesDeSeguridadSocial];
  if (!fechas.every(esFechaIso)) throw new PlanillaInvalida('Escriba las fechas de la planilla (AAAA-MM-DD).');
  if (datos.hasta < datos.desde) throw new PlanillaInvalida('El período termina antes de empezar.');
  if (diasDelPeriodo(datos) > MAXIMO_DE_DIAS_DEL_PERIODO) {
    throw new PlanillaInvalida('El período de una planilla no pasa de 31 días.');
  }
  if (datos.mesDeSeguridadSocial !== primerDiaDelMes(datos.mesDeSeguridadSocial)) {
    throw new PlanillaInvalida('El mes del IGSS es el primer día del mes al que se declara.');
  }
  if (!(TIPOS_DE_PLANILLA_ACTIVOS as readonly string[]).includes(datos.tipo)) {
    throw new PlanillaInvalida('Ese tipo de planilla todavía no se puede crear.');
  }
  if ((datos.tipo === 'complementaria') !== (datos.complementaA !== null)) {
    throw new PlanillaInvalida(
      'Solo una complementaria indica la planilla que completa, y toda complementaria la indica.',
    );
  }
  validarSegunElTipo(datos);
}

/** Lo propio de las de vacaciones y de las de una prestación anual. */
function validarSegunElTipo(datos: DatosDePlanilla): void {
  if (datos.tipo === 'vacaciones') validarDeVacaciones(datos);
  if (esDePrestacionAnual(datos.tipo)) return validarDePrestacion(datos);
  if (datos.periodoDePrestacion) throw new PlanillaInvalida('Esa planilla no paga un período de prestación.');
}

/** Lo que tiene una planilla recién creada: borrador, sin quien calcule, apruebe o anule, y con los totales en cero. */
export const ESTADO_INICIAL_DE_PLANILLA = {
  estado: 'borrador',
  calculadaPor: null,
  calculadaEn: null,
  aprobadaPor: null,
  aprobadaEn: null,
  motivoBajoMinimo: null,
  motivoSinDocumento: null,
  aprobadaPorLaMismaPersona: false,
  anuladaPor: null,
  anuladaEn: null,
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  totalDevengado: '0.00',
  totalDescuentos: '0.00',
  totalNeto: '0.00',
  totalAportes: '0.00',
  totalProvisiones: '0.00',
} as const;
