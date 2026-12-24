import type { DefinicionModulo } from './definicion-modulo.js';
import { verificarPermisosDeSoporte } from './permisos-de-soporte.js';
import { modulosNombrados, type RequisitoDeModulos } from './requisito-de-modulos.js';

/**
 * Revisiones de lo que declara un módulo. Un fallo es un error de programación:
 * se detecta al arrancar el servidor, antes de atender ninguna petición.
 */

/** Cada variable empieza con la clave de su módulo y su valor predeterminado cumple su esquema. */
function verificarConfiguracion(modulo: DefinicionModulo): void {
  for (const variable of modulo.configuracion ?? []) {
    if (!variable.clave.startsWith(`${modulo.clave}.`)) {
      throw new Error(`La configuración "${variable.clave}" debe empezar con "${modulo.clave}.".`);
    }
    if (!variable.esquema.safeParse(variable.predeterminado).success) {
      throw new Error(`El valor predeterminado de "${variable.clave}" no cumple su esquema.`);
    }
    if (variable.requeridaParaOperar && variable.predeterminado !== null) {
      throw new Error(`La configuración requerida "${variable.clave}" debe tener \`null\` como predeterminado.`);
    }
  }
}

/** El permiso "ver todos" de cada recurso con alcance lo declara el mismo módulo. */
function verificarRecursosConAlcance(modulo: DefinicionModulo): void {
  const declarados = new Set(modulo.permisos.map((permiso) => permiso.clave));
  const sinPermiso = (modulo.recursosConAlcance ?? []).find((recurso) => !declarados.has(recurso.permisoVerTodos));
  if (sinPermiso) {
    throw new Error(
      `El recurso "${sinPermiso.clave}" usa el permiso "${sinPermiso.permisoVerTodos}", que su módulo no declara.`,
    );
  }
  const sinPermisoAsignar = (modulo.recursosConAlcance ?? []).find(
    (recurso) => !declarados.has(recurso.permisoAsignar),
  );
  if (sinPermisoAsignar) {
    throw new Error(
      `El recurso "${sinPermisoAsignar.clave}" usa el permiso "${sinPermisoAsignar.permisoAsignar}", que su módulo no declara.`,
    );
  }
  const incoherente = (modulo.recursosConAlcance ?? []).find((recurso) => recurso.alcance.recurso !== recurso.clave);
  if (incoherente) {
    throw new Error(
      `El alcance del recurso "${incoherente.clave}" declara otra clave: "${incoherente.alcance.recurso}".`,
    );
  }
}

/** Cada recurso sensible es del módulo, no se repite y su permiso lo declara el mismo módulo. */
function verificarRecursosSensibles(modulo: DefinicionModulo): void {
  const declarados = new Set(modulo.permisos.map((permiso) => permiso.clave));
  const vistos = new Set<string>();
  for (const { recurso, permisoParaVer } of modulo.recursosSensibles ?? []) {
    if (!recurso.startsWith(`${modulo.clave}.`)) {
      throw new Error(`El recurso sensible "${recurso}" debe empezar con "${modulo.clave}.".`);
    }
    if (vistos.has(recurso)) throw new Error(`El recurso sensible "${recurso}" está declarado dos veces.`);
    vistos.add(recurso);
    if (!declarados.has(permisoParaVer)) {
      throw new Error(`El recurso sensible "${recurso}" usa el permiso "${permisoParaVer}", que su módulo no declara.`);
    }
  }
}

/** Los módulos de los que depende están instalados. */
function verificarDependencias(modulo: DefinicionModulo, instalados: ReadonlySet<string>): void {
  const faltante = (modulo.dependeDe ?? []).find((dependencia) => !instalados.has(dependencia));
  if (faltante) throw new Error(`El módulo "${modulo.clave}" depende de "${faltante}", que no está registrado.`);
  const usada = (modulo.usaTablasDe ?? []).find((clave) => !instalados.has(clave));
  if (usada) throw new Error(`El módulo "${modulo.clave}" usa las tablas de "${usada}", que no está registrado.`);
}

/** Lo que nombra un requisito existe, es de otro módulo y no está ya garantizado por `dependeDe`. */
function verificarRequisito(
  modulo: DefinicionModulo,
  declarado: RequisitoDeModulos & { clave: string },
  instalados: ReadonlySet<string>,
): void {
  if (declarado.conAlgunModulo?.length === 0) {
    throw new Error(`"${declarado.clave}" declara \`conAlgunModulo\` vacío.`);
  }
  for (const clave of modulosNombrados(declarado)) {
    if (!instalados.has(clave)) {
      throw new Error(`"${declarado.clave}" pide el módulo "${clave}", que no está registrado.`);
    }
    if (clave === modulo.clave || modulo.dependeDe?.includes(clave)) {
      throw new Error(`"${declarado.clave}" pide "${clave}", que su módulo ya garantiza.`);
    }
  }
}

/** Los requisitos de permisos y variables son válidos, y ningún «ver todos» lleva uno (cambiaría el alcance). */
function verificarRequisitos(modulo: DefinicionModulo, instalados: ReadonlySet<string>): void {
  for (const declarado of [...modulo.permisos, ...(modulo.configuracion ?? [])]) {
    verificarRequisito(modulo, declarado, instalados);
  }
  const verTodos = new Set((modulo.recursosConAlcance ?? []).map((recurso) => recurso.permisoVerTodos));
  const marcado = modulo.permisos.find((p) => verTodos.has(p.clave) && (p.requiereModulo || p.conAlgunModulo));
  if (marcado) throw new Error(`El permiso "${marcado.clave}" es un «ver todos»: no puede pedir otros módulos.`);
}

/** @throws Error con el primer problema que encuentre en la declaración del módulo. */
export function verificarDeclaracion(modulo: DefinicionModulo, instalados: ReadonlySet<string>): void {
  verificarConfiguracion(modulo);
  verificarRecursosConAlcance(modulo);
  verificarRecursosSensibles(modulo);
  verificarPermisosDeSoporte(modulo);
  verificarDependencias(modulo, instalados);
  verificarRequisitos(modulo, instalados);
}
