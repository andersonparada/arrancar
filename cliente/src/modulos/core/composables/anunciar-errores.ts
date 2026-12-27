import { usarAvisos } from '../almacenes/avisos';
import { avisoDeErrores } from '../utilidades/aviso-de-errores';
import { SELECTOR_ENFOCABLE } from '../utilidades/foco';
import { estaSaliendo } from '../utilidades/ventana-saliente';

const MARCADO = '[aria-invalid="true"]';

/** Donde se buscan los campos: la ventana que está encima, o la página. */
function alcance(): HTMLElement {
  const dialogos = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
  // La confirmación recién aceptada sigue dibujada un instante: con un servidor rápido el error llega antes de que se vaya.
  const ventanas = dialogos.filter((ventana) => !estaSaliendo(ventana));
  return ventanas[ventanas.length - 1] ?? document.body;
}

/** Abre los `<details>` que esconden un campo. */
function abrirDetalles(campo: Element): void {
  for (let seccion = campo.closest('details'); seccion; seccion = seccion.parentElement?.closest('details') ?? null)
    seccion.open = true;
}

/** Toca el botón de cada sección plegada (`aria-controls` + `aria-expanded`) que lo esconde; dice si tocó alguno. */
function abrirPorBoton(campo: Element, donde: HTMLElement): boolean {
  let toco = false;
  for (let seccion = campo.parentElement; seccion; seccion = seccion.parentElement) {
    if (!seccion.id) continue;
    const boton = donde.querySelector<HTMLElement>(`[aria-controls="${seccion.id}"][aria-expanded="false"]`);
    boton?.click();
    toco ||= !!boton;
  }
  return toco;
}

/** Abre toda sección plegada que esconda un campo marcado; dice si hay que esperar a que se dibuje. */
function desplegarMarcados(donde: HTMLElement): boolean {
  let esperar = false;
  donde.querySelectorAll(MARCADO).forEach((campo) => {
    abrirDetalles(campo);
    esperar = abrirPorBoton(campo, donde) || esperar;
  });
  return esperar;
}

/** El primer campo marcado o, si el error está escrito sin campo, el primer texto que lo dice. */
function primerError(donde: HTMLElement, mensajes: ReadonlySet<string>): HTMLElement | null {
  const candidatos = donde.querySelectorAll<HTMLElement>(`${MARCADO}, p, span, li`);
  const esError = (nodo: HTMLElement) => nodo.matches(MARCADO) || mensajes.has(nodo.textContent?.trim() ?? '');
  return Array.from(candidatos).find((nodo) => esError(nodo) && nodo.getClientRects().length > 0) ?? null;
}

function llevarA(destino: HTMLElement): void {
  const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  destino.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
  const control = destino.matches(SELECTOR_ENFOCABLE)
    ? destino
    : destino.querySelector<HTMLElement>(SELECTOR_ENFOCABLE);
  control?.focus({ preventScroll: true });
}

/** Lleva al primer error y, si hace falta, lo dice en un aviso. */
function mostrar(donde: HTMLElement, mensajes: string[]): void {
  const primero = primerError(donde, new Set(mensajes));
  if (primero) llevarA(primero);
  const avisos = usarAvisos();
  const enPantalla = document.body.innerText;
  const avisados = avisos.avisos.filter((aviso) => aviso.tipo === 'error').map((aviso) => aviso.mensaje);
  const texto = avisoDeErrores({ mensajes, seVe: (mensaje) => enPantalla.includes(mensaje), avisados });
  if (texto) avisos.error(texto);
}

function anunciar(mensajes: string[]): void {
  const donde = alcance();
  if (desplegarMarcados(donde)) setTimeout(() => mostrar(donde, mensajes), 0);
  else mostrar(donde, mensajes);
}

let pendientes: string[] = [];

/**
 * Al no poder guardar: lleva al primer campo con error, lo enfoca y avisa. Espera a que la pantalla dibuje los errores
 * (y a los avisos que ponga quien guardó, para no repetirlos). Sin navegador no hace nada.
 */
export function anunciarErrores(errores: Record<string, string>): void {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  // Un mensaje vacío no es un error: buscarlo daría con cualquier texto en blanco de la pantalla.
  const nuevos = Object.values(errores).filter(Boolean);
  const programado = pendientes.length > 0;
  pendientes.push(...nuevos);
  if (programado || !nuevos.length) return;
  setTimeout(() => {
    const mensajes = pendientes;
    pendientes = [];
    anunciar(mensajes);
  }, 0);
}
