import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { GoceCalculado, PagoDeVacaciones, PagoDelGoce } from '../../servicios/vacaciones.api';

const decimalesDe = (numero: number): number => {
  if (Number.isInteger(numero)) return 0;
  return Number.isInteger(Math.round(numero * 1000) / 100) ? 1 : 2;
};

/** «17 días», «1 día», «6.5 días», «6.75 días»: sin decimales que no dicen nada y sin redondear los que sí. */
export const dias = (cuantos: string | number): string =>
  formatearCantidad(cuantos, Number(cuantos) === 1 ? 'día' : 'días', decimalesDe(Number(cuantos)));

const AVISOS: Record<string, (detalle: string | null) => string> = {
  goce_antes_del_anio: () => 'Todavía no cumple el año: se le adelantan las vacaciones.',
  saldo_de_vacaciones_desconocido: () =>
    'No se sabe cuántos días tiene pendientes. Revise su saldo inicial antes de dar las vacaciones.',
  goce_mayor_que_el_saldo: (detalle) =>
    `Pide más de lo que tiene pendiente (${dias(detalle ?? 0)}): lo demás sale de su año en curso.`,
  goce_partido: (detalle) => `Es la parte ${detalle} de las vacaciones de este año: escriba el motivo.`,
  septimo_se_paga_en_vacaciones: (detalle) =>
    `Falta completar el séptimo de esa semana: ${formatearMonto(detalle)}. Se paga en la planilla de vacaciones.`,
  septimo_se_paga_en_complementaria: (detalle) =>
    `Falta completar el séptimo de esa semana: ${formatearMonto(detalle)}. Se paga en una planilla complementaria de esa semana.`,
  diario_sin_historial: () => 'No hay pagos anteriores: el pago por día sale de su último salario.',
  diario_menor_que_vigente: (detalle) =>
    `El pago por día (promedio) es menor que el de su salario de hoy: ${formatearMonto(detalle)} por día del mes, descansos incluidos.`,
  comision_historia_parcial: (detalle) =>
    `Solo hay pagos de ${detalle} meses que se promedian. Agregue lo que ganó antes, con comisiones y su día de descanso, en sus saldos iniciales; mientras tanto el promedio es provisional.`,
  comision_sin_historia: () =>
    'No hay comisiones anteriores para promediar. Escriba su promedio antes de pagar. Si ingresó hace poco y no tiene ninguna planilla aprobada, también puede aprobar antes su planilla ordinaria.',
  comision_sin_historia_con_sueldo: () =>
    'Faltan las comisiones de los meses anteriores: el promedio está incompleto. Si ingresó hace poco y no tiene ninguna planilla aprobada, puede aprobar antes su planilla ordinaria.',
  comision_meses_sin_comision: (detalle) => `No hay comisión en ${detalle}. Confirme si no hubo.`,
  comision_saldo_inicial: () =>
    'Las cifras del saldo inicial, ¿incluyen las comisiones y su día de descanso? Confírmelo.',
  diario_subido_al_minimo: () => 'El pago por día se subió al salario mínimo.',
  goce_con_complemento: (detalle) =>
    `Con su sueldo no alcanza: por sus comisiones u horas extra se le deben además ${formatearMonto(detalle)}. Págueselos en una planilla de vacaciones antes de que salga; si ya salió, de inmediato.`,
};

const CRUCES: Record<string, string> = {
  vacaciones: 'otras vacaciones',
  ausencia: 'una falta o permiso',
  trabajo: 'trabajo anotado',
};

export const avisosDelGoce = ({ avisos }: GoceCalculado): string[] =>
  avisos.map(({ codigo, detalle }) => AVISOS[codigo]?.(detalle) ?? codigo);

/** Lo que ya hay anotado en esos días y no deja guardar; `null` si nada. */
export function textoDeLosCruces({ cruces }: GoceCalculado): string | null {
  if (!cruces.length) return null;
  const lista = cruces.map(({ fecha, tipo }) => `${formatearFecha(fecha)} (${CRUCES[tipo] ?? tipo})`);
  return `No se pueden guardar: en esos días ya hay algo anotado el ${lista.join(', ')}. Anúlelo o cambie las fechas.`;
}

/** Quien sale de un mes y entra a otro deja al segundo con menos salario declarado. */
export function avisoDeDosMeses({ primerDia, ultimoDia }: GoceCalculado, pago: PagoDeVacaciones): string | null {
  if (pago !== 'planilla' || primerDia.slice(0, 7) === ultimoDia.slice(0, 7)) return null;
  return 'Pasan de un mes a otro: el IGSS las declara en el mes en que se pagan, y el otro mes puede quedar bajo la cuota mínima.';
}

export interface FilaDelGoce {
  etiqueta: string;
  valor: string;
}

const sinGastar = ({ dias: lista }: GoceCalculado): string =>
  lista
    .filter((dia) => dia.tipo !== 'habil')
    .map((dia) => `${formatearFecha(dia.fecha)}${dia.tipo === 'medio_asueto' ? ' (gasta medio)' : ''}`)
    .join(', ');

/** Las fechas y los días, en el orden en que se le explican a la persona. */
export function filasDelGoce(goce: GoceCalculado): FilaDelGoce[] {
  const descansos = sinGastar(goce);
  return [
    { etiqueta: 'Último día de vacaciones', valor: formatearFecha(goce.ultimoDia) },
    { etiqueta: 'Regresa a trabajar', valor: formatearFecha(goce.regreso) },
    { etiqueta: 'Días que se pagan', valor: dias(goce.diasCalendario) },
    ...(descansos ? [{ etiqueta: 'Descansos y asuetos', valor: descansos }] : []),
    { etiqueta: 'Pendientes de años cumplidos', valor: goce.saldo === null ? 'No se sabe' : dias(goce.saldo) },
  ];
}

/** El pago que corresponde, para quien ve montos y solo si se paga aparte. */
export function textoDelPago(pago: PagoDelGoce | null, forma: PagoDeVacaciones): string | null {
  if (pago === null || forma !== 'planilla') return null;
  const porDia = pago.tramos.map(({ salarioDiario }) => formatearMonto(salarioDiario)).join(' y ');
  const origen =
    pago.metodo === 'salario_vigente'
      ? 'según su sueldo'
      : `promedio del ${formatearFecha(pago.ventanaDesde)} al ${formatearFecha(pago.ventanaHasta)}`;
  return `${formatearMonto(pago.total)} (${porDia} por día, ${origen}), antes de bonificación y descuentos.`;
}

/** Los avisos de la cuenta, con el del cambio de mes. */
export function avisosQueSeVen(goce: GoceCalculado, pago: PagoDeVacaciones): string[] {
  const deDosMeses = avisoDeDosMeses(goce, pago);
  return [...avisosDelGoce(goce), ...(deDosMeses ? [deDosMeses] : [])];
}
