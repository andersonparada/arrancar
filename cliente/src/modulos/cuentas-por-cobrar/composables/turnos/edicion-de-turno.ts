import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Caja } from '../../servicios/cajas.api';
import type { Turno } from '../../servicios/turnos.api';

/** Resultado de revisar el fondo escrito: el monto con dos decimales o lo que hay que corregir. */
export type FondoRevisado = { fondo: string; error?: undefined } | { fondo?: undefined; error: string };

const FONDO_VALIDO = /^\d{1,12}(\.\d{1,2})?$/;

/** El fondo con el que se abre la caja: un monto de cero o más, con hasta dos decimales (el servidor lo vuelve a revisar). */
export function revisarFondo(texto: string | number | null): FondoRevisado {
  const escrito = sinMiles(String(texto ?? '').trim());
  if (!escrito) return { error: 'Escriba el fondo inicial; si la caja abre sin efectivo, escriba 0.' };
  if (!FONDO_VALIDO.test(escrito)) {
    return { error: 'Escriba el fondo solo con números y hasta dos decimales, por ejemplo 500 o 500.50.' };
  }
  return { fondo: Number(escrito).toFixed(2) };
}

/**
 * Las cajas donde se puede ofrecer abrir turno: con turno, activas y sin uno abierto, por nombre. Es solo para no
 * ofrecer lo que de seguro falla; el servidor decide siempre.
 */
export function cajasParaAbrir(cajas: Caja[], abiertos: Turno[]): Caja[] {
  const ocupadas = new Set(abiertos.map((turno) => turno.cajaId));
  return cajas
    .filter((caja) => caja.clase === 'con_turno' && caja.activa && !ocupadas.has(caja.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Las cajas como opciones de un selector, por nombre; con `todas`, la opción de no filtrar. */
export function opcionesDeCajas(cajas: Caja[], vacia: string): OpcionDeRegistro[] {
  const opciones = cajas
    .map((caja) => ({ valor: caja.id, texto: caja.activa ? caja.nombre : `${caja.nombre} (inactiva)` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: vacia }, ...opciones];
}

/** Lo que va a pasar al abrir, dicho en una frase para confirmarla antes de enviar. */
export const resumenDeApertura = (cajaNombre: string, fondoConFormato: string): string =>
  `Se abrirá un turno en «${cajaNombre}» con un fondo inicial de ${fondoConFormato}. Usted responderá por el dinero de esta caja hasta cerrarla.`;

/** Los turnos más recientes primero. */
export const masRecientesPrimero = (turnos: Turno[]): Turno[] =>
  [...turnos].sort((a, b) => b.abiertoEn.localeCompare(a.abiertoEn));

/** Lo que el usuario puede hacer para abrir un turno: abrir exige además ver las cajas, de donde se elige la caja. */
export type AccesoParaAbrir = 'completo' | 'sin-ver-cajas' | 'ninguno';

/** @param puede Pregunta si la sesión tiene un permiso. */
export function accesoParaAbrir(puede: (permiso: string) => boolean): AccesoParaAbrir {
  if (!puede('cuentas-por-cobrar.turnos.abrir')) return 'ninguno';
  return puede('cuentas-por-cobrar.cajas.ver') ? 'completo' : 'sin-ver-cajas';
}
