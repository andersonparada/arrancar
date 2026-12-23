/**
 * Lo que un permiso o una variable pide de **otros** módulos, además del suyo. Es solo presentación: decide qué se
 * ofrece (roles, sesión, configuración), no relaja ninguna guardia ni borra lo guardado.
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

/** Todos los módulos que el requisito nombra, exigidos o alternativos. */
export function modulosNombrados(requisito: RequisitoDeModulos): readonly string[] {
  return [...modulosExigidos(requisito), ...(requisito.conAlgunModulo ?? [])];
}

/** Si con los módulos activos se cumple el requisito; sin requisito siempre se cumple. */
export function cumpleModulos(requisito: RequisitoDeModulos, moduloActivo: (clave: string) => boolean): boolean {
  const { conAlgunModulo } = requisito;
  return modulosExigidos(requisito).every(moduloActivo) && (!conAlgunModulo || conAlgunModulo.some(moduloActivo));
}
