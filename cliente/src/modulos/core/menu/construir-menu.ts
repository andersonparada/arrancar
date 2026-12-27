import type { Component } from 'vue';
import { cumpleModulos } from '../acceso/requisito-de-modulos';
import { SECCIONES_DEL_MENU } from '../textos';
import type { DefinicionModuloCliente, EntradaMenu, GrupoMenu, SeccionMenu } from '../tipos';

export interface FiltroMenu {
  moduloActivo: (clave: string) => boolean;
  puede: (permiso: string) => boolean;
  /** Si la función de la empresa (clave de configuración) está encendida. */
  funcionEncendida?: (clave: string) => boolean;
  /** Valor de una variable pública de la empresa, o el predeterminado. */
  config?: <T>(clave: string, predeterminado: T) => T;
  esSuperacceso: boolean;
}

export interface SeccionVisible {
  /** Única en todo el menú (`clientes/administracion`), para recordar si está abierta. */
  clave: string;
  titulo: string;
  entradas: EntradaMenu[];
}

export interface GrupoVisible {
  clave: string;
  titulo: string;
  icono: Component;
  secciones: SeccionVisible[];
  /**
   * Con una sola sección el separador ("Administración") no aporta nada: sus
   * opciones van directo bajo el grupo.
   */
  conSecciones: boolean;
  ordenEnInicio?: number;
}

const ORDEN_DE_SECCIONES = Object.keys(SECCIONES_DEL_MENU) as SeccionMenu[];

function grupoPermitido(grupo: GrupoMenu, modulo: string, filtro: FiltroMenu): boolean {
  return grupo.soloSuperacceso ? filtro.esSuperacceso : filtro.moduloActivo(modulo);
}

function permisosCumplidos(entrada: EntradaMenu, filtro: FiltroMenu): boolean {
  return (
    [entrada.permiso, ...(entrada.ademasPermisos ?? [])].every((permiso) => !permiso || filtro.puede(permiso)) &&
    (!entrada.algunPermiso || entrada.algunPermiso.some((permiso) => filtro.puede(permiso)))
  );
}

function entradaPermitida(entrada: EntradaMenu, filtro: FiltroMenu): boolean {
  return (
    permisosCumplidos(entrada, filtro) &&
    cumpleModulos(entrada, (clave) => filtro.moduloActivo(clave)) &&
    [entrada.requiereFuncion ?? []].flat().every((clave) => filtro.funcionEncendida?.(clave) === true) &&
    (entrada.disponible?.(filtro) ?? true)
  );
}

function seccionesVisibles(grupo: GrupoMenu, filtro: FiltroMenu): SeccionVisible[] {
  const permitidas = grupo.entradas.filter((entrada) => entradaPermitida(entrada, filtro));
  return ORDEN_DE_SECCIONES.map((seccion) => ({
    clave: `${grupo.clave}/${seccion}`,
    titulo: SECCIONES_DEL_MENU[seccion],
    entradas: permitidas.filter((entrada) => entrada.seccion === seccion),
  })).filter((seccion) => seccion.entradas.length > 0);
}

function grupoVisible(grupo: GrupoMenu, filtro: FiltroMenu): GrupoVisible {
  const secciones = seccionesVisibles(grupo, filtro);
  const { clave, titulo, icono, ordenEnInicio } = grupo;
  return { clave, titulo, icono, ordenEnInicio, secciones, conSecciones: secciones.length > 1 };
}

/** Los grupos permitidos tal como cada módulo los ofrece: una pantalla que dos comparten sale en ambos. */
export function gruposPermitidos(modulos: readonly DefinicionModuloCliente[], filtro: FiltroMenu): GrupoVisible[] {
  return modulos
    .flatMap((modulo) => modulo.menu.filter((grupo) => grupoPermitido(grupo, modulo.clave, filtro)))
    .map((grupo) => grupoVisible(grupo, filtro));
}

/**
 * El menú que ve el usuario: un grupo por módulo activo (o de soporte) con sus
 * secciones en orden. Los grupos y las secciones vacías no se muestran.
 */
export function construirMenu(modulos: readonly DefinicionModuloCliente[], filtro: FiltroMenu): GrupoVisible[] {
  return sinRepetidas(gruposPermitidos(modulos, filtro)).filter((grupo) => grupo.secciones.length > 0);
}

/** Una pantalla que dos módulos ofrecen sale una sola vez, en el primer grupo. */
function sinRepetidas(grupos: GrupoVisible[]): GrupoVisible[] {
  const vistas = new Set<string>();
  const primeraVez = ({ ruta }: EntradaMenu) => !vistas.has(ruta) && Boolean(vistas.add(ruta));
  return grupos.map((grupo) => {
    const secciones = grupo.secciones
      .map((seccion) => ({ ...seccion, entradas: seccion.entradas.filter(primeraVez) }))
      .filter((seccion) => seccion.entradas.length > 0);
    return { ...grupo, secciones, conSecciones: secciones.length > 1 };
  });
}

const contiene = (ruta: string) => (entrada: EntradaMenu) =>
  ruta === entrada.ruta || ruta.startsWith(`${entrada.ruta}/`);

/** El grupo y la sección de una ruta (y de sus subpáginas), para abrirlos al entrar. */
export function plegablesDeLaRuta(grupos: GrupoVisible[], ruta: string): string[] {
  for (const grupo of grupos) {
    const seccion = grupo.secciones.find((s) => s.entradas.some(contiene(ruta)));
    if (seccion) return [grupo.clave, seccion.clave];
  }
  return [];
}
