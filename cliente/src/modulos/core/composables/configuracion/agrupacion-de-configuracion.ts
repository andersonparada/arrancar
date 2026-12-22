import type { VariableConfiguracion } from '../../servicios/configuracion.api';
import { GRUPOS_DE_CONFIGURACION, NOMBRE_CONFIGURACION_GENERAL } from '../../textos';

/** Clave con la que se agrupan las variables del core y de otras piezas que no son un módulo. */
export const MODULO_GENERAL = 'general';
const PREFIJOS_GENERALES = new Set(['core']);

export interface GrupoDeConfiguracion {
  clave: string;
  titulo: string;
  variables: VariableConfiguracion[];
}

export interface ModuloDeConfiguracion {
  clave: string;
  nombre: string;
  total: number;
  grupos: GrupoDeConfiguracion[];
}

/** Módulo al que pertenece una variable (`bancos.cheques.imprimir` es de `bancos`). */
export function moduloDe(clave: string): string {
  const prefijo = clave.split('.')[0] ?? '';
  return PREFIJOS_GENERALES.has(prefijo) || !prefijo ? MODULO_GENERAL : prefijo;
}

/** Grupo de una variable: la segunda parte de la clave. */
export const grupoDe = (clave: string): string => clave.split('.')[1] ?? '';

/** Subtítulo legible; sin texto propio, la clave con espacios y mayúscula inicial. */
export function tituloDeGrupo(grupo: string): string {
  const conocido = GRUPOS_DE_CONFIGURACION[grupo];
  if (conocido) return conocido;
  const texto = grupo.replaceAll('_', ' ').replaceAll('-', ' ').trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Deja las variables cuya descripción o clave contiene todas las palabras escritas (sin importar tildes ni mayúsculas). */
export function filtrarVariables(variables: VariableConfiguracion[], texto: string): VariableConfiguracion[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return variables;
  return variables.filter((variable) => {
    const contenido = normalizar(`${variable.descripcion} ${variable.clave}`);
    return palabras.every((palabra) => contenido.includes(palabra));
  });
}

function nombreDelModulo(clave: string, nombres: Record<string, string>): string {
  if (clave === MODULO_GENERAL) return NOMBRE_CONFIGURACION_GENERAL;
  return nombres[clave] ?? tituloDeGrupo(clave);
}

function gruposDe(variables: VariableConfiguracion[]): GrupoDeConfiguracion[] {
  const porGrupo = new Map<string, VariableConfiguracion[]>();
  for (const variable of variables) {
    const grupo = grupoDe(variable.clave);
    porGrupo.set(grupo, [...(porGrupo.get(grupo) ?? []), variable]);
  }
  return [...porGrupo]
    .map(([clave, lista]) => ({ clave, titulo: tituloDeGrupo(clave), variables: lista }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
}

/**
 * Agrupa por módulo (solo los que tienen variables) y dentro por grupo. «General» va primero y los demás por nombre.
 * `nombres` es el nombre legible de cada módulo (el del menú).
 */
export function agruparPorModulo(
  variables: VariableConfiguracion[],
  nombres: Record<string, string>,
): ModuloDeConfiguracion[] {
  const porModulo = new Map<string, VariableConfiguracion[]>();
  for (const variable of variables) {
    const modulo = moduloDe(variable.clave);
    porModulo.set(modulo, [...(porModulo.get(modulo) ?? []), variable]);
  }
  return [...porModulo]
    .map(([clave, lista]) => ({
      clave,
      nombre: nombreDelModulo(clave, nombres),
      total: lista.length,
      grupos: gruposDe(lista),
    }))
    .sort(
      (a, b) =>
        Number(b.clave === MODULO_GENERAL) - Number(a.clave === MODULO_GENERAL) ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
}

/** El módulo elegido en el enlace, si existe entre los que tienen variables; si no, ninguno (se ven todos). */
export const moduloValido = (modulos: ModuloDeConfiguracion[], elegido: string | null) =>
  elegido && modulos.some((m) => m.clave === elegido) ? elegido : null;

/** El módulo que pide `?modulo=` (lo que venga en la dirección), si es uno con variables. */
export const moduloDelEnlace = (modulos: ModuloDeConfiguracion[], valor: unknown) =>
  moduloValido(modulos, typeof valor === 'string' ? valor : null);

interface ModuloConMenu {
  clave: string;
  menu: readonly { clave: string; titulo?: string }[];
}

/** El nombre de cada módulo es el de su grupo del menú: no se inventan nombres. */
export function nombresDeModulos(modulos: readonly ModuloConMenu[]): Record<string, string> {
  return Object.fromEntries(
    modulos.flatMap(({ clave, menu }) => {
      const titulo = menu.find((grupo) => grupo.clave === clave)?.titulo ?? menu[0]?.titulo;
      return titulo ? [[clave, titulo]] : [];
    }),
  );
}
