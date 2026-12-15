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

/** La opción elegida si es la única; si hay varias, hay que escoger (no se adivina de dónde sale el dinero). */
export const unicaOpcion = (opciones: readonly OpcionBuscable<string>[]): string =>
  opciones.length === 1 ? opciones[0]!.valor : '';
