import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';

/** El mensaje cuando el documento del libro no se puede anular: el número solo se muestra si el operador ve la compra. */
export function mensajeDeCompraLigada(compra: { numero: number; anioDeNumero: number } | null): string {
  return compra
    ? `Anule primero la compra de ganado ${numeroConAnio(compra.numero, compra.anioDeNumero, '/')}.`
    : 'El documento está ligado a una compra de ganado de una finca que usted no tiene asignada.';
}
