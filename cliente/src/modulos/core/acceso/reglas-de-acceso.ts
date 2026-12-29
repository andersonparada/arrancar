import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router';
import { cumpleModulos } from './requisito-de-modulos';

/** Lo que las reglas necesitan saber de la sesión. */
export interface SesionParaAcceso {
  autenticado: boolean;
  esSuperacceso: boolean;
  debeCambiarContrasena?: boolean;
  empresa: unknown;
  puede(permiso: string): boolean;
  moduloActivo(clave: string): boolean;
  funcionEncendida?(clave: string): boolean;
}

/** La pantalla del cambio obligatorio de contraseña. */
export const RUTA_DE_CONTRASENA = 'cambiar-contrasena';

type Destino = Pick<RouteLocationNormalized, 'meta' | 'name' | 'fullPath'>;

/** Devuelve a dónde desviar, `true` para entrar ya, o nada para que decida la siguiente regla. */
/** Claves de los módulos del registro del cliente. */
type Modulos = ReadonlySet<string>;

type Regla = (destino: Destino, sesion: SesionParaAcceso, modulos: Modulos) => RouteLocationRaw | true | undefined;

const paginaPublica: Regla = ({ meta, name }, sesion) => {
  if (!meta.publica) return undefined;
  return sesion.autenticado && name === 'iniciar-sesion' ? { name: 'inicio' } : true;
};

const exigeSesion: Regla = ({ fullPath }, sesion) =>
  sesion.autenticado ? undefined : { name: 'iniciar-sesion', query: { volver: fullPath } };

/** Con la contraseña que le puso otra persona solo se puede cambiarla; sin ese pendiente, esa pantalla no hace falta. */
const exigeContrasenaPropia: Regla = ({ name }, sesion) => {
  if (name === RUTA_DE_CONTRASENA) return sesion.debeCambiarContrasena ? true : { name: 'inicio' };
  return sesion.debeCambiarContrasena ? { name: RUTA_DE_CONTRASENA } : undefined;
};

const exigeSuperacceso: Regla = ({ meta }, sesion) =>
  meta.soloSuperacceso && !sesion.esSuperacceso ? { name: 'sin-permiso' } : undefined;

const exigeEmpresa: Regla = ({ meta }, sesion) =>
  (meta.requiereEmpresa ?? true) && !sesion.empresa ? { name: 'elegir-empresa' } : undefined;

const exigePermiso: Regla = ({ meta }, sesion) => {
  const todos = [...(meta.permiso ? [meta.permiso] : []), ...(meta.ademasPermisos ?? [])];
  const faltaAlguno = todos.some((permiso) => !sesion.puede(permiso));
  const sinNinguno = meta.algunPermiso !== undefined && !meta.algunPermiso.some((permiso) => sesion.puede(permiso));
  return faltaAlguno || sinNinguno ? { name: 'sin-permiso' } : undefined;
};

/** El módulo dueño de la ruta sale del prefijo de su permiso; solo cuentan las claves del registro. */
function moduloDuenoDeLaRuta(meta: Destino['meta'], modulos: Modulos): string | undefined {
  const clave = meta.permiso?.split('.')[0];
  return clave && modulos.has(clave) ? clave : undefined;
}

/** Deben estar activos el módulo dueño **y** los que la ruta pida (`requiereModulo`, `conAlgunModulo`). */
const exigeModulo: Regla = ({ meta }, sesion, modulos) => {
  const activo = (clave: string) => sesion.moduloActivo(clave);
  const dueno = moduloDuenoDeLaRuta(meta, modulos);
  const apagado = (dueno !== undefined && !activo(dueno)) || !cumpleModulos(meta, activo);
  return apagado ? { name: 'sin-permiso', query: { motivo: 'modulo' } } : undefined;
};

const exigeFuncion: Regla = ({ meta }, sesion) =>
  meta.requiereFuncion && sesion.funcionEncendida?.(meta.requiereFuncion) !== true
    ? { name: 'sin-permiso', query: { motivo: 'funcion' } }
    : undefined;

/** En este orden: la primera regla que decide gana. */
const REGLAS: Regla[] = [
  paginaPublica,
  exigeSesion,
  exigeContrasenaPropia,
  exigeSuperacceso,
  exigeEmpresa,
  exigeModulo,
  exigePermiso,
  exigeFuncion,
];

/**
 * Decide a dónde ir antes de entrar a una ruta: inicio de sesión, elegir
 * empresa o "sin permiso". Es solo navegación; la API valida lo mismo.
 */
export function resolverAcceso(
  destino: Destino,
  sesion: SesionParaAcceso,
  modulos: Modulos = new Set(),
): RouteLocationRaw | true {
  for (const regla of REGLAS) {
    const decision = regla(destino, sesion, modulos);
    if (decision !== undefined) return decision;
  }
  return true;
}
