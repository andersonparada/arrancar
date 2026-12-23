/** La ayuda de la fecha al anular; el período contable solo se menciona si la empresa lleva Contabilidad. */
export function ayudaDeLaFechaDeAnulacion(conContabilidad: boolean): string {
  const base = 'Si la deja vacía, es hoy.';
  return conContabilidad ? `${base} Debe caer en un período contable abierto.` : base;
}
