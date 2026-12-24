import type { AccionesPorRecurso, DefinicionModulo } from './definicion-modulo.js';

/** Si el permiso solo sirve para mirar o llevarse datos: soporte no necesita que se clasifique. */
export const esDeConsulta = (permiso: string): boolean => /\.(ver|exportar)$/.test(permiso);

/** Las claves completas de una lista de acciones por recurso. */
export const clavesDe = (acciones: AccionesPorRecurso): string[] =>
  Object.entries(acciones).flatMap(([recurso, lista]) => lista.map((accion) => `${recurso}.${accion}`));

/** Lo que el módulo deja escribir a soporte, además de la consulta. */
export const permisosQueConfigura = (modulo: DefinicionModulo): string[] =>
  clavesDe(modulo.permisosDeSoporte?.configura ?? {});

/**
 * Las listas solo nombran permisos declarados por el módulo, que no sean de consulta, y cada uno una sola vez. Lo que
 * **falta** clasificar no se exige aquí: soporte no lo puede usar y una prueba lo señala.
 * @throws Error con el primer permiso mal clasificado.
 */
export function verificarPermisosDeSoporte(modulo: DefinicionModulo): void {
  const { configura = {}, soloEmpresa = {} } = modulo.permisosDeSoporte ?? {};
  const declarados = new Set(modulo.permisos.map((permiso) => permiso.clave));
  const vistos = new Set<string>();
  for (const clave of [...clavesDe(configura), ...clavesDe(soloEmpresa)]) {
    const lista = `La lista de soporte de "${modulo.clave}" nombra "${clave}"`;
    if (!declarados.has(clave)) throw new Error(`${lista}, que el módulo no declara.`);
    if (esDeConsulta(clave)) throw new Error(`${lista}, que es de consulta y no se clasifica.`);
    if (vistos.has(clave)) throw new Error(`${lista} dos veces.`);
    vistos.add(clave);
  }
}
