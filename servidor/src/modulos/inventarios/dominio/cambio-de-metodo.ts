import type { MetodoDeCosteo } from './costeo/tipos.js';
import { CambioDeMetodoSinAutorizacion } from './errores-de-cambio-de-metodo.js';

const AUTORIZACION_MAXIMA = 60;
const MOTIVO_MAXIMO = 500;

/** Lo que pide quien registra el cambio de método (§6.13). */
export interface PedidoDeCambioDeMetodo {
  metodo: MetodoDeCosteo;
  autorizacionSatNumero: string;
  autorizacionSatFecha: string;
  motivo?: string | null;
}

/** El cambio ya revisado: con `desde` calculado, nunca escrito a mano. */
export interface CambioDeMetodo {
  metodo: MetodoDeCosteo;
  autorizacionSatNumero: string;
  autorizacionSatFecha: string;
  desde: string;
  motivo: string | null;
}

/**
 * El día desde el que rige un cambio autorizado por la SAT: el 1 de enero del año **siguiente** al de la autorización
 * (ISR art. 41; reglamento AG 213-2013 art. 31, V-1).
 */
export function desdeDelCambio(fechaDeAutorizacion: string): string {
  return `${Number(fechaDeAutorizacion.slice(0, 4)) + 1}-01-01`;
}

const esFechaReal = (fecha: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(fecha) && new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) === fecha;

function exigirAutorizacion(numero: string, fecha: string, hoy: string): void {
  if (numero.length === 0 || !esFechaReal(fecha)) throw new CambioDeMetodoSinAutorizacion();
  if (numero.length > AUTORIZACION_MAXIMA)
    throw new CambioDeMetodoSinAutorizacion('El número de la autorización no puede pasar de 60 caracteres.');
  if (fecha > hoy) throw new CambioDeMetodoSinAutorizacion('La fecha de la autorización no puede ser futura.');
}

/**
 * Revisa la autorización y calcula desde cuándo rige el cambio.
 * @throws CambioDeMetodoSinAutorizacion si falta el número o la fecha, el número pasa de 60 caracteres, la fecha no
 * existe o es posterior a hoy, o el motivo pasa de 500 caracteres.
 */
export function revisarCambioDeMetodo(pedido: PedidoDeCambioDeMetodo, hoy: string): CambioDeMetodo {
  const numero = pedido.autorizacionSatNumero.trim();
  const fecha = pedido.autorizacionSatFecha;
  const motivo = pedido.motivo?.trim() || null;
  exigirAutorizacion(numero, fecha, hoy);
  if (motivo && motivo.length > MOTIVO_MAXIMO)
    throw new CambioDeMetodoSinAutorizacion('El motivo no puede pasar de 500 caracteres.');
  return {
    metodo: pedido.metodo,
    autorizacionSatNumero: numero,
    autorizacionSatFecha: fecha,
    desde: desdeDelCambio(fecha),
    motivo,
  };
}
