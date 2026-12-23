/** Qué hacer cuando no hay cajas: sin Bancos no se crean cajas con turno, solo existe la de venta directa. */
export const ayudaSinCajas = (conBancos: boolean): string =>
  conBancos
    ? 'Cree la primera con «Nueva caja» y después asígnela a sus cajeros desde «Accesos». Solo ve las cajas que se le asignaron.'
    : 'Aquí aparece la caja para vender sin turno. Solo ve las cajas que se le asignaron.';
