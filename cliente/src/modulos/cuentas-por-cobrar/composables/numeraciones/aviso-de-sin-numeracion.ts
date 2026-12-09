import type { Numeracion } from '../../servicios/numeraciones.api';

const esDeVenta = (numeracion: Numeracion): boolean => numeracion.documento === 'venta' && numeracion.formaId !== null;

/**
 * Lo que dejaría de poder hacerse si `numeracion` deja de estar activa (se inactiva o se elimina), o `null` si nada:
 * pasa cuando era la única activa que numeraba ventas de su forma para ese destino (la general, o la de su caja
 * cuando no hay una general activa). Solo usa lo que ya está en pantalla; el servidor decide siempre.
 */
export function avisoDeSinNumeracion(numeracion: Numeracion, todas: Numeracion[]): string | null {
  if (!numeracion.activa || !esDeVenta(numeracion)) return null;
  const otras = todas.filter(
    (otra) => otra.id !== numeracion.id && otra.activa && esDeVenta(otra) && otra.formaId === numeracion.formaId,
  );
  const forma = numeracion.formaNombre ?? 'esta forma';
  if (numeracion.cajaId === null) {
    if (otras.some((otra) => otra.cajaId === null)) return null;
    return `No se podrá vender con la forma ${forma} en las cajas que no tengan numeración propia, hasta que haya otra numeración general activa.`;
  }
  if (otras.some((otra) => otra.cajaId === null || otra.cajaId === numeracion.cajaId)) return null;
  return `No se podrá vender con la forma ${forma} en la caja ${numeracion.cajaNombre ?? 'de esta numeración'}.`;
}

/** El texto de la confirmación al inactivar: lo que deja de hacer y, si aplica, el aviso de quedarse sin numerar. */
export function consecuenciaDeInactivar(numeracion: Numeracion, todas: Numeracion[]): string {
  const aviso = avisoDeSinNumeracion(numeracion, todas);
  const base = 'Dejará de numerar documentos nuevos; lo ya emitido se conserva tal como está.';
  return aviso ? `${base} ${aviso}` : base;
}
