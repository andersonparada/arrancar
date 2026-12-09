/** Cuántos estados de antes se guardan para deshacer. */
export const MAXIMO_DE_PASOS = 50;
/** Pulsaciones seguidas sobre lo mismo, con menos de esto entre una y otra, son un solo paso (milisegundos). */
export const VENTANA_PARA_JUNTAR_MS = 1000;

/**
 * La pila de deshacer y rehacer del editor. Es inmutable: cada función devuelve un historial nuevo, y los estados
 * (`T`) no se modifican nunca (las funciones de movimiento devuelven formatos nuevos).
 */
export interface Historial<T> {
  readonly pasado: readonly T[];
  readonly presente: T;
  readonly futuro: readonly T[];
  /** Qué se estaba moviendo en el último cambio (para juntar pulsaciones) y cuándo. */
  readonly ultimo: { readonly clave: string; readonly instante: number } | null;
}

export const crearHistorial = <T>(inicial: T): Historial<T> => ({
  pasado: [],
  presente: inicial,
  futuro: [],
  ultimo: null,
});

export interface OrigenDelCambio {
  /** Lo que se cambió (p. ej. `beneficiario`); si es igual al del cambio anterior y llegó pronto, se junta. Sin clave, nunca se junta. */
  clave?: string;
  /** El reloj, en milisegundos. */
  instante: number;
}

function sePuedeJuntar<T>(historial: Historial<T>, origen: OrigenDelCambio): boolean {
  const { ultimo } = historial;
  if (!ultimo || origen.clave === undefined || historial.pasado.length === 0) return false;
  return ultimo.clave === origen.clave && origen.instante - ultimo.instante < VENTANA_PARA_JUNTAR_MS;
}

/** Anota un cambio. Lo rehacible se pierde; un cambio que deja el estado igual no es un paso. */
export function registrarCambio<T>(historial: Historial<T>, nuevo: T, origen: OrigenDelCambio): Historial<T> {
  if (Object.is(nuevo, historial.presente)) return historial;
  const ultimo = origen.clave === undefined ? null : { clave: origen.clave, instante: origen.instante };
  if (sePuedeJuntar(historial, origen)) return { ...historial, presente: nuevo, futuro: [], ultimo };
  const pasado = [...historial.pasado, historial.presente].slice(-MAXIMO_DE_PASOS);
  return { pasado, presente: nuevo, futuro: [], ultimo };
}

export const puedeDeshacer = <T>(historial: Historial<T>): boolean => historial.pasado.length > 0;
export const puedeRehacer = <T>(historial: Historial<T>): boolean => historial.futuro.length > 0;

export function deshacer<T>(historial: Historial<T>): Historial<T> {
  if (!puedeDeshacer(historial)) return historial;
  const pasado = historial.pasado.slice(0, -1);
  const presente = historial.pasado[historial.pasado.length - 1] as T;
  return { pasado, presente, futuro: [historial.presente, ...historial.futuro], ultimo: null };
}

export function rehacer<T>(historial: Historial<T>): Historial<T> {
  if (!puedeRehacer(historial)) return historial;
  const [presente, ...futuro] = historial.futuro as [T, ...T[]];
  return { pasado: [...historial.pasado, historial.presente], presente, futuro, ultimo: null };
}

/** Deja el estado actual como punto de partida y vacía las pilas (al guardar o al cerrar). */
export const vaciarHistorial = <T>(historial: Historial<T>): Historial<T> => crearHistorial(historial.presente);
