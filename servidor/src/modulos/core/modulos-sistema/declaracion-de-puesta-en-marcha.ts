import type { DefinicionModulo } from './definicion-modulo.js';
import type { DefinicionPasoDePuestaEnMarcha } from './definicion-paso-de-puesta-en-marcha.js';

/** Módulos de cuyos permisos puede pedir un paso: el propio, `core`, los esenciales y aquellos de los que depende. */
function modulosPermitidos(modulo: DefinicionModulo, todos: ReadonlyMap<string, DefinicionModulo>): Set<string> {
  const permitidos = new Set([modulo.clave, 'core', ...(modulo.dependeDe ?? [])]);
  for (const otro of todos.values()) if (otro.esencial) permitidos.add(otro.clave);
  return permitidos;
}

function moduloDelPermiso(permiso: string, todos: ReadonlyMap<string, DefinicionModulo>): string | undefined {
  return [...todos.values()].find((otro) => otro.permisos.some((p) => p.clave === permiso))?.clave;
}

function verificarPermisosDelPaso(
  modulo: DefinicionModulo,
  paso: DefinicionPasoDePuestaEnMarcha,
  todos: ReadonlyMap<string, DefinicionModulo>,
): void {
  const permitidos = modulosPermitidos(modulo, todos);
  for (const permiso of paso.permisos) {
    const dueno = moduloDelPermiso(permiso, todos);
    if (!dueno) throw new Error(`El paso "${paso.clave}" pide el permiso "${permiso}", que ningún módulo declara.`);
    if (!permitidos.has(dueno)) {
      throw new Error(
        `El paso "${paso.clave}" pide el permiso "${permiso}" del módulo "${dueno}", que no es suyo ni de core, esencial o de su dependencia.`,
      );
    }
  }
  if (!paso.permisos.some((permiso) => permiso.endsWith('.ver'))) {
    throw new Error(`El paso "${paso.clave}" debe exigir al menos un permiso \`.ver\` del dato que consulta.`);
  }
}

/** @throws Error con el primer problema que encuentre en los pasos de puesta en marcha del módulo. */
export function verificarPuestaEnMarcha(modulo: DefinicionModulo, todos: ReadonlyMap<string, DefinicionModulo>): void {
  const vistas = new Set<string>();
  for (const paso of modulo.puestaEnMarcha ?? []) {
    if (!paso.clave.startsWith(`${modulo.clave}.`)) {
      throw new Error(`El paso de puesta en marcha "${paso.clave}" debe empezar con "${modulo.clave}.".`);
    }
    if (vistas.has(paso.clave))
      throw new Error(`El paso de puesta en marcha "${paso.clave}" está declarado dos veces.`);
    vistas.add(paso.clave);
    verificarPermisosDelPaso(modulo, paso, todos);
  }
}
