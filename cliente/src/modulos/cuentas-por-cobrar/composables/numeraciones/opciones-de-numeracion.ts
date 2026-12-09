import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { CajaParaElegir } from '../../servicios/cajas-para-elegir.api';
import type { FormaDeVenta } from '../../servicios/formas.api';

const porTexto = (a: { texto: string }, b: { texto: string }) => a.texto.localeCompare(b.texto, 'es');

/** Las formas activas por nombre, con «Elija una forma» primero. */
export function opcionesDeFormas(formas: readonly FormaDeVenta[]): OpcionBuscable<string | null>[] {
  const activas = formas
    .filter((forma) => forma.activa)
    .map((forma) => ({ valor: forma.id as string | null, texto: forma.nombre }))
    .sort(porTexto);
  return [{ valor: null, texto: 'Elija una forma' }, ...activas];
}

/** Las cajas activas por nombre; la primera opción es la numeración general, sin caja. */
export function opcionesDeCajas(cajas: readonly CajaParaElegir[]): OpcionBuscable<string | null>[] {
  const activas = cajas
    .filter((caja) => caja.activa !== false)
    .map((caja) => ({ valor: caja.id as string | null, texto: caja.nombre }))
    .sort(porTexto);
  return [{ valor: null, texto: 'Todas las cajas (numeración general)' }, ...activas];
}
