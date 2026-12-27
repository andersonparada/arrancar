import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { ChequeraParaPagar, CuentaParaPagar } from '../../servicios/referencias-de-planilla.api';

const porTexto = (a: OpcionBuscable<string>, b: OpcionBuscable<string>): number =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Las cuentas desde las que se puede transferir o retirar: activas, en quetzales y que no sean tarjeta; por nombre. */
export function opcionesDeCuentas(cuentas: readonly CuentaParaPagar[]): OpcionBuscable<string>[] {
  return cuentas
    .filter((c) => c.activo && c.moneda === 'GTQ' && c.tipo !== 'tarjeta_de_credito')
    .map((c) => ({ valor: c.id, texto: c.bancoNombre ? `${c.nombre} · ${c.bancoNombre}` : c.nombre }))
    .sort(porTexto);
}

/** Las chequeras activas con cheques disponibles; las de la carga inicial no se emiten. Por nombre. */
export function opcionesDeChequeras(chequeras: readonly ChequeraParaPagar[]): OpcionBuscable<string>[] {
  return chequeras
    .filter((c) => c.activa && !c.deApertura && c.disponibles > 0)
    .map((c) => ({
      valor: c.id,
      texto: `${c.cuentaBancariaNombre}${c.serie ? ` · serie ${c.serie}` : ''} · ${c.disponibles} ${
        c.disponibles === 1 ? 'cheque disponible' : 'cheques disponibles'
      }`,
    }))
    .sort(porTexto);
}

/** El texto de una opción sin cuántos cheques le quedan, para nombrarla dentro de una frase. */
export const sinDisponibles = (texto: string): string => texto.replace(/ · \d+ cheques? disponibles?$/, '');

/** La opción elegida si es la única; si hay varias, hay que escoger (no se adivina de dónde sale el dinero). */
export const unicaOpcion = (opciones: readonly OpcionBuscable<string>[]): string =>
  opciones.length === 1 ? opciones[0]!.valor : '';

/**
 * Lo que se dice si quien paga no puede ver de dónde sale el dinero con esa forma: cada forma pide su propio permiso.
 * Nulo si puede verlo o si la forma no usa Bancos.
 */
export function avisoSinPermisoDeMedios(
  forma: string,
  permisos: { cuentas: boolean; chequeras: boolean },
): string | null {
  if (forma === 'cheques' && !permisos.chequeras)
    return 'Su usuario no puede ver las chequeras: pida ese permiso, o que haga este pago quien lo tiene.';
  if (forma === 'transferencia' && !permisos.cuentas)
    return 'Su usuario no puede ver las cuentas bancarias: pida el permiso a quien las administra, o que haga este pago.';
  return null;
}
