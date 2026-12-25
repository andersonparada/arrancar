import { ConfirmacionDeInicioRequerida, CorreccionDeInicioNoPermitida } from './errores-de-trabajador.js';
import { formatearDiaMesAnio } from './fecha-iso.js';
import { sumarDias } from './periodos-de-planilla.js';

/** La planilla más avanzada en la que la relación ya tiene un recibo vigente. */
export type ReciboEnPlanilla = 'calculada' | 'aprobada';

/** Lo ya registrado de la persona antes de una fecha: solo en cuántos días y cuál es el último, sin detalles. */
export interface RegistrosAnteriores {
  total: number;
  ultima: string | null;
}

export interface SituacionDeLaCorreccion {
  actual: string;
  nueva: string;
  reciboEn: ReciboEnPlanilla | null;
  /** Desde cuándo rige la primera condición que ve el usuario; tras un traslado puede no ver la más antigua. */
  primeraCondicion: string | null;
  /** Desde cuándo rige la segunda condición de la relación; nulo si solo hay una. */
  segundoCambio: string | null;
  registros: RegistrosAnteriores;
  fechaDeCorte: string | null;
  confirmaQueQuitaTiempo: boolean;
}

const YA_TIENE_PAGOS =
  'Ya tiene recibos en una planilla aprobada, aunque el pago se haya anulado. Corrija "Antigüedad desde": de ahí salen vacaciones, aguinaldo, Bono 14 e indemnización. Si trabajó días que no se le pagaron, páguelos aparte.';

function exigirSinRecibos({ reciboEn, actual, nueva }: SituacionDeLaCorreccion): void {
  if (reciboEn === null) return;
  if (reciboEn === 'calculada') {
    throw new CorreccionDeInicioNoPermitida('Vuelva la planilla a borrador (eso borra sus recibos).');
  }
  throw new CorreccionDeInicioNoPermitida(
    nueva < actual
      ? YA_TIENE_PAGOS
      : 'Ya tiene recibos en una planilla aprobada: la fecha de ingreso no se puede atrasar.',
  );
}

/** Sin ver la primera condición no se corrige: quedaría una condición de antes del ingreso. */
function exigirPrimeraCondicion({ actual, primeraCondicion }: SituacionDeLaCorreccion): void {
  if (primeraCondicion === actual) return;
  throw new CorreccionDeInicioNoPermitida(
    'Su usuario no ve todas las condiciones de la persona (pudo estar en otra localidad o grupo de pago): pida la corrección a quien las ve todas.',
  );
}

/** Atrasar no puede dejar fuera de la relación nada de lo que ya se anotó ni alcanzar el siguiente cambio. */
function exigirQueSePuedaAtrasar(situacion: SituacionDeLaCorreccion): void {
  const { nueva, segundoCambio, registros } = situacion;
  if (segundoCambio !== null && nueva >= segundoCambio) {
    throw new CorreccionDeInicioNoPermitida(
      `Desde el ${formatearDiaMesAnio(segundoCambio)} la persona tiene otro cambio de condiciones: la fecha de ingreso debe ser anterior.`,
    );
  }
  if (registros.total > 0 && registros.ultima !== null) {
    const dias = registros.total === 1 ? '1 día' : `${registros.total} días`;
    throw new CorreccionDeInicioNoPermitida(
      `Hay registros de la persona en ${dias} antes de esa fecha (el último, del ${formatearDiaMesAnio(registros.ultima)}).`,
    );
  }
}

/**
 * Si la fecha de ingreso puede pasar de `actual` a `nueva`.
 * @throws CorreccionDeInicioNoPermitida o ConfirmacionDeInicioRequerida.
 */
export function exigirCorreccionDeInicio(situacion: SituacionDeLaCorreccion): void {
  const { actual, nueva, fechaDeCorte } = situacion;
  exigirSinRecibos(situacion);
  exigirPrimeraCondicion(situacion);
  if (fechaDeCorte !== null && fechaDeCorte < nueva) {
    throw new CorreccionDeInicioNoPermitida('Corrija primero el saldo inicial: su corte es anterior a esa fecha.');
  }
  if (nueva < actual) return;
  exigirQueSePuedaAtrasar(situacion);
  if (!situacion.confirmaQueQuitaTiempo) throw new ConfirmacionDeInicioRequerida();
}

export interface AvisoDeCorreccion {
  codigo: string;
  detalle: string;
}

export interface EfectosDeLaCorreccion {
  actual: string;
  nueva: string;
  contratoEscrito: boolean;
  conSaldoInicial: boolean;
  /** Meses (`AAAA-MM-01`) ya presentados o pagados al IGSS entre los que toca la corrección. */
  mesesDeclarados: readonly string[];
  cubrePeriodoAprobado: boolean;
}

const avisoDelPapel = (contratoEscrito: boolean): AvisoDeCorreccion => ({
  codigo: 'papeles_por_rehacer',
  detalle: contratoEscrito
    ? 'Rehaga el contrato con la fecha correcta y vuelva a enviarlo a la Dirección General de Trabajo.'
    : 'Vuelva a entregar la constancia del contrato verbal con la fecha correcta y anótelo.',
});

/** Solo al adelantar quedan días nuevos sin anotar. */
function avisosDeLosDiasNuevos({ actual, nueva, cubrePeriodoAprobado }: EfectosDeLaCorreccion): AvisoDeCorreccion[] {
  if (nueva > actual) return [];
  const desde = formatearDiaMesAnio(nueva);
  const hasta = formatearDiaMesAnio(sumarDias(actual, -1));
  const sinAnotar = {
    codigo: 'dias_sin_trabajo_anotado',
    detalle: `Entre el ${desde} y el ${hasta} no hay trabajo anotado. Si trabajó, anótelo.`,
  };
  const aprobado = {
    codigo: 'dias_en_periodo_aprobado',
    detalle:
      'Parte de esos días está en un período ya aprobado. Si los trabajó, páguelos con una planilla complementaria. Si gana sueldo fijo, anote el monto de esos días como novedad: la complementaria no lo calcula sola.',
  };
  return cubrePeriodoAprobado ? [sinAnotar, aprobado] : [sinAnotar];
}

/** Lo que conviene hacer después de corregir; no bloquea nada. */
export function avisosDeLaCorreccion(efectos: EfectosDeLaCorreccion): AvisoDeCorreccion[] {
  const saldo = { codigo: 'revise_el_saldo_inicial', detalle: 'Revise el saldo inicial de la persona.' };
  const igss = efectos.mesesDeclarados.map((mes) => ({
    codigo: 'igss_ya_presentado',
    detalle: `La declaración del IGSS de ${mes.slice(5, 7)}/${mes.slice(0, 4)} ya está presentada: revísela con su contador.`,
  }));
  return [
    avisoDelPapel(efectos.contratoEscrito),
    ...(efectos.conSaldoInicial ? [saldo] : []),
    ...igss,
    ...avisosDeLosDiasNuevos(efectos),
  ];
}
