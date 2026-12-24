/** Lo marcado como error en la pantalla: la casilla, o el aviso de un campo que no la tiene (un interruptor). */
export const CASILLA_MALA = '[aria-invalid="true"], [data-error-de-casilla]';

/** Lleva la pantalla y el foco a la primera casilla que el servidor no aceptó, que puede haber quedado fuera de la vista. */
export function irALaPrimeraCasillaMala(raiz: Pick<ParentNode, 'querySelector'> | null): void {
  const casilla = raiz?.querySelector<HTMLElement>(CASILLA_MALA);
  if (!casilla) return;
  casilla.scrollIntoView({ block: 'center' });
  casilla.focus({ preventScroll: true });
}

const casillaDecimal = 'input[inputmode="decimal"]';

/** Al tocar una casilla de número se selecciona lo que tiene: lo que se escriba lo reemplaza, no se le pega. */
export function seleccionarAlEntrar({ target }: Event): void {
  if (!(target instanceof HTMLInputElement) || !target.matches(casillaDecimal)) return;
  // Después del toque: si no, el navegador deja el cursor donde cayó el dedo.
  requestAnimationFrame(() => target.select());
}

/** Lleva a la casilla de una persona en una labor, o a la primera vacía de la labor. */
export function irALaCasillaDeLaLabor(raiz: ParentNode, { clave, ref }: { clave: number; ref?: string }): void {
  const tarjeta = raiz.querySelector(`[data-tarjeta="${clave}"]`);
  const casillas = [...(tarjeta?.querySelectorAll<HTMLInputElement>(casillaDecimal) ?? [])];
  const casilla = ref
    ? casillas.find((c) => c.dataset.persona === ref)
    : (casillas.find((c) => c.value === '') ?? casillas[0]);
  if (!casilla) return;
  casilla.scrollIntoView?.({ block: 'center' });
  casilla.focus({ preventScroll: true });
}

/** Lleva a lo que la barra anuncia: cantidades por revisar o lo que no se aceptó. */
export function irALosAvisos(raiz: Pick<ParentNode, 'querySelector'>): void {
  const avisos = raiz.querySelector<HTMLElement>('[data-avisos-del-dia]');
  avisos?.scrollIntoView({ block: 'nearest' });
  avisos?.focus({ preventScroll: true });
}

/** Al abrir una labor se ve desde su cabecera; al cerrarla, que no quede fuera de la pantalla. */
export function mostrarLaTarjeta(clave: number, bloque: 'start' | 'nearest'): void {
  document.querySelector(`[data-tarjeta="${clave}"]`)?.scrollIntoView({ block: bloque });
}
