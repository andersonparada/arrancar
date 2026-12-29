export const idDelMes = (mes: string) => `dinero-${mes}`;

/** Abre la tarjeta de ese mes y la lleva a la vista, con el foco en ella. */
export function irAlMes(mes: string): void {
  const tarjeta = document.getElementById(idDelMes(mes));
  if (!(tarjeta instanceof HTMLDetailsElement)) return;
  tarjeta.open = true;
  tarjeta.scrollIntoView({ block: 'start', behavior: 'smooth' });
  tarjeta.querySelector('summary')?.focus({ preventScroll: true });
}
