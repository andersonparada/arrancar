import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import type { ConstanciaDeVacaciones } from '../dto/constancia-de-vacaciones.dto.js';
import { esProyectoDeImpreso, ddmmaaaaConBarras as fecha } from './marcas-del-impreso.js';
import { conSuUnidad } from './escritura-de-la-cuenta.js';

/**
 * La versión vigente del texto. Cuando cambie una palabra, se conserva la anterior y se sube este número: la constancia ya
 * firmada se reimprime como se emitió.
 */
export const VERSION_DE_LA_CONSTANCIA_DE_VACACIONES = 1;

export interface HojaDeVacaciones {
  filas: { rotulo: string; valor: string }[];
  notas: string[];
  leyenda: string;
}

const LEYENDA =
  'Con mi firma o huella hago constar que la empresa me dio vacaciones en las fechas escritas arriba. Este papel no es un recibo de dinero.';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;

const conSuDia = (dia: string): string => `${DIAS[new Date(`${dia}T00:00:00Z`).getUTCDay()]} ${fecha(dia)}`;

/** Cómo y cuándo se le pagan, sin montos. */
function elPago({ pago, planilla }: ConstanciaDeVacaciones): string {
  if (pago === 'con_su_sueldo') return 'Se pagan con su sueldo de esos días.';
  if (pago === 'ya_pagado') return 'Estas vacaciones ya estaban pagadas.';
  if (planilla === null || esProyectoDeImpreso(planilla.estado)) {
    return 'Se pagan aparte de su sueldo, en una planilla de vacaciones.';
  }
  const enLaPlanilla = `En la planilla de vacaciones ${numeroConAnio(planilla.numero, planilla.anio, '/')}`;
  // Solo se afirma un pago que consta; la fecha de la planilla es la programada.
  if (planilla.pagadoEl !== null) return `${enLaPlanilla}. Se pagó el ${fecha(planilla.pagadoEl)}.`;
  return `${enLaPlanilla}, con pago programado para el ${fecha(planilla.fechaDePago)}.`;
}

/** Lo que dice la constancia que firma la persona (CT art. 137), en palabras de todos los días. */
export function armarConstanciaDeVacaciones(constancia: ConstanciaDeVacaciones): HojaDeVacaciones {
  const { trabajador, saldo } = constancia;
  const filas = [
    { rotulo: 'Trabajador', valor: `${trabajador.nombre} (${trabajador.codigo})` },
    { rotulo: 'Puesto', valor: trabajador.puesto },
    { rotulo: 'Sale de vacaciones', valor: conSuDia(constancia.primerDia) },
    { rotulo: 'Último día de vacaciones', valor: conSuDia(constancia.ultimoDia) },
    { rotulo: 'Regresa a trabajar', valor: conSuDia(constancia.regreso) },
    { rotulo: 'Días de vacaciones', valor: `${conSuUnidad(constancia.diasHabiles, 'día')} de trabajo` },
    {
      rotulo: 'Días de descanso pagado',
      valor: `${constancia.diasCalendario} en total, contando descansos y asuetos`,
    },
    { rotulo: 'Pago', valor: elPago(constancia) },
    ...(saldo === null
      ? []
      : [{ rotulo: 'Le quedan pendientes', valor: `${conSuUnidad(saldo, 'día')} de años ya cumplidos` }]),
  ];
  return { filas, notas: ['Las vacaciones son para descansar: en esos días no se trabaja.'], leyenda: LEYENDA };
}
