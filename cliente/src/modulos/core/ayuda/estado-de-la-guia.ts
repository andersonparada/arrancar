/**
 * Lo que cada persona decide sobre su guía «Primeros pasos»: qué grupos ocultó y qué pasos omitió. Es una preferencia
 * del navegador (por usuario y empresa): perderla solo vuelve a mostrar la guía, porque lo hecho se recalcula en el
 * servidor, que nunca lee ni confía en lo omitido.
 */

export interface EstadoDeLaGuia {
  /** Grupos que la persona ocultó con «Ocultar». */
  ocultos: string[];
  /** Pasos con «No lo necesito». */
  omitidos: string[];
  /** Grupos que la persona ya conocía al ocultar la guía: los que no estén aquí son «nuevos». */
  conocidos: string[];
}

export type AlmacenDeLaGuia = Pick<Storage, 'getItem' | 'setItem'>;

export const ESTADO_INICIAL_DE_LA_GUIA: EstadoDeLaGuia = { ocultos: [], omitidos: [], conocidos: [] };

const MAXIMO_DE_CLAVES = 200;
const MAXIMO_DE_LARGO = 100;

/** La llave con que se guarda; sin usuario o sin empresa no se guarda nada. */
export function claveDeLaGuia(usuarioId: string | undefined, empresaId: string | undefined): string | null {
  return usuarioId && empresaId ? `arrancar.guia.${usuarioId}.${empresaId}` : null;
}

/** El navegador puede negar el acceso (modo privado, datos bloqueados): entonces no se recuerda nada. */
export function almacenDelNavegador(): AlmacenDeLaGuia | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Solo textos cortos y pocos: lo guardado en el navegador no se toma como confiable. */
function listaDeTextos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAXIMO_DE_LARGO)
    .slice(0, MAXIMO_DE_CLAVES);
}

/** Lo guardado para esa llave, o el estado inicial si no hay nada o está dañado. */
export function leerEstadoDeLaGuia(clave: string | null, almacen: AlmacenDeLaGuia | null): EstadoDeLaGuia {
  if (!clave) return ESTADO_INICIAL_DE_LA_GUIA;
  try {
    const guardado: unknown = JSON.parse(almacen?.getItem(clave) ?? 'null');
    if (typeof guardado !== 'object' || guardado === null) return ESTADO_INICIAL_DE_LA_GUIA;
    const { ocultos, omitidos, conocidos } = guardado as Record<string, unknown>;
    return { ocultos: listaDeTextos(ocultos), omitidos: listaDeTextos(omitidos), conocidos: listaDeTextos(conocidos) };
  } catch {
    return ESTADO_INICIAL_DE_LA_GUIA;
  }
}

export function guardarEstadoDeLaGuia(clave: string | null, estado: EstadoDeLaGuia, almacen: AlmacenDeLaGuia | null) {
  if (!clave) return;
  try {
    almacen?.setItem(clave, JSON.stringify(estado));
  } catch {
    // Sin almacenamiento la guía funciona igual; solo no se recuerda al volver.
  }
}

const unir = (lista: string[], nuevos: string[]): string[] => [...new Set([...lista, ...nuevos])];

/** Oculta el grupo y recuerda cuáles grupos conocía la persona, para avisarle de los que aparezcan después. */
export function ocultarGrupo(estado: EstadoDeLaGuia, grupo: string, gruposActuales: string[]): EstadoDeLaGuia {
  return { ...estado, ocultos: unir(estado.ocultos, [grupo]), conocidos: unir(estado.conocidos, gruposActuales) };
}

/** Vuelve a mostrar todos los grupos (el botón «Guía de inicio» del menú). */
export function mostrarTodosLosGrupos(estado: EstadoDeLaGuia): EstadoDeLaGuia {
  return { ...estado, ocultos: [] };
}

/** Da por vistos los grupos nuevos: dejan de anunciarse y se muestran completos. */
export function conocerGrupos(estado: EstadoDeLaGuia, grupos: string[]): EstadoDeLaGuia {
  return { ...estado, conocidos: unir(estado.conocidos, grupos) };
}

export function omitirPaso(estado: EstadoDeLaGuia, paso: string): EstadoDeLaGuia {
  return { ...estado, omitidos: unir(estado.omitidos, [paso]) };
}

export function reanudarPaso(estado: EstadoDeLaGuia, paso: string): EstadoDeLaGuia {
  return { ...estado, omitidos: estado.omitidos.filter((clave) => clave !== paso) };
}

/**
 * Grupos que aparecieron después de que la persona ocultó la guía: solo se anuncian mientras haya algo oculto.
 * Si no ocultó nada, los grupos nuevos se muestran como cualquier otro.
 */
export function gruposNuevos(estado: EstadoDeLaGuia, grupos: string[]): string[] {
  if (estado.ocultos.length === 0) return [];
  return grupos.filter((grupo) => !estado.ocultos.includes(grupo) && !estado.conocidos.includes(grupo));
}
