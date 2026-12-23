/**
 * Lo que una opción de menú, una ruta o un paso pide de **otros** módulos, además del suyo (el servidor usa la misma
 * forma en permisos y variables). Es solo presentación.
 */
export interface RequisitoDeModulos {
  /** Uno o varios módulos que deben estar activos (todos). */
  requiereModulo?: string | readonly string[];
  /** Basta con que uno de estos módulos esté activo. */
  conAlgunModulo?: readonly string[];
}

/** Los módulos que `requiereModulo` exige, siempre como lista. */
export function modulosExigidos({ requiereModulo }: RequisitoDeModulos): readonly string[] {
  return typeof requiereModulo === 'string' ? [requiereModulo] : (requiereModulo ?? []);
}

/** Si con los módulos activos se cumple el requisito; sin requisito siempre se cumple. */
export function cumpleModulos(requisito: RequisitoDeModulos, moduloActivo: (clave: string) => boolean): boolean {
  const { conAlgunModulo } = requisito;
  return modulosExigidos(requisito).every(moduloActivo) && (!conAlgunModulo || conAlgunModulo.some(moduloActivo));
}
