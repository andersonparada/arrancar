import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { GoceCalculado, PagoDeVacaciones, SolicitudDeGoce } from '../../servicios/vacaciones.api';

/** Lo más que se propone de una vez: un año de derecho (CT art. 130). */
const DIAS_DE_UN_ANIO = 15;
const SABADO = 6;

export const OPCIONES_DE_PAGO: { valor: PagoDeVacaciones; texto: string }[] = [
  { valor: 'planilla', texto: 'Aparte, antes de salir (lo normal)' },
  { valor: 'con_su_sueldo', texto: 'Con su sueldo de esos días (ya pagado completo)' },
  { valor: 'ya_pagado', texto: 'Ya se le habían pagado' },
];

export interface EdicionDeGoce {
  abierta: boolean;
  trabajadorId: string | null;
  primerDia: string;
  diasHabiles: string;
  /** Falso mientras los días sean la propuesta del saldo. */
  diasEscritos: boolean;
  pago: PagoDeVacaciones;
  observaciones: string;
  sabadoNoSeTrabaja: boolean;
}

export const goceCerrado = (): EdicionDeGoce => ({
  abierta: false,
  trabajadorId: null,
  primerDia: '',
  diasHabiles: '',
  diasEscritos: false,
  pago: 'planilla',
  observaciones: '',
  sabadoNoSeTrabaja: false,
});

export const personasParaElegir = (personas: { id: string; nombre: string }[]): OpcionDeRegistro[] =>
  [...personas]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre }));

/** ¿Ya se sabe lo suficiente para pedirle la cuenta al servidor? */
export const sePuedeCalcular = ({ trabajadorId, primerDia, diasHabiles }: EdicionDeGoce): boolean =>
  Boolean(trabajadorId) && /^\d{4}-\d{2}-\d{2}$/.test(primerDia) && Number(diasHabiles) > 0;

/** ¿La respuesta que llega es todavía de la persona y la fecha que están en pantalla, y los días siguen sin escribirse? */
export const admiteLaPropuesta = (actual: EdicionDeGoce, pedido: EdicionDeGoce): boolean =>
  !actual.diasEscritos && actual.trabajadorId === pedido.trabajadorId && actual.primerDia === pedido.primerDia;

export function solicitudDeGoce(edicion: EdicionDeGoce): SolicitudDeGoce {
  return {
    trabajadorId: edicion.trabajadorId ?? '',
    primerDia: edicion.primerDia,
    diasHabiles: edicion.diasHabiles.trim(),
    pago: edicion.pago,
    observaciones: edicion.observaciones.trim() || null,
    sabadoNoSeTrabaja: edicion.sabadoNoSeTrabaja,
  };
}

/** Los días que se proponen según lo pendiente, en medios días y sin pasar de un año; vacío si no hay nada pendiente. */
export function diasPropuestos(saldo: string | null): string {
  const enMedios = Math.floor(Number(saldo ?? 0) * 2) / 2;
  return enMedios > 0 ? String(Math.min(enMedios, DIAS_DE_UN_ANIO)) : '';
}

const esSabado = (fecha: string): boolean => new Date(`${fecha}T00:00:00Z`).getUTCDay() === SABADO;

/**
 * Se ofrece «El sábado no lo trabaja» si la cuenta le gastó un sábado o lo hace regresar un sábado (la constancia no puede
 * decir que vuelve un día que no trabaja), o si ya se marcó.
 */
export function ofreceSabadoLibre(edicion: EdicionDeGoce, goce: GoceCalculado | null): boolean {
  if (edicion.sabadoNoSeTrabaja) return true;
  if (!goce) return false;
  return esSabado(goce.regreso) || goce.dias.some((dia) => dia.tipo === 'habil' && esSabado(dia.fecha));
}

/** Cuándo el servidor exige escribir algo en las observaciones; vacío si son opcionales. */
export function ayudaDeObservaciones(edicion: EdicionDeGoce, goce: GoceCalculado | null): string {
  if (edicion.pago === 'ya_pagado') return 'Escriba cuándo y con qué se pagaron.';
  if (edicion.sabadoNoSeTrabaja) return 'Escriba por qué no trabaja los sábados.';
  if (goce && goce.parte > 1) return 'Escriba por qué se parten las vacaciones.';
  return 'Opcional.';
}
