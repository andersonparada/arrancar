import type { GrupoPermisos, Rol } from '../../servicios/roles.api';
import { normalizarTexto } from '../../utilidades/busqueda-de-opciones';
import type { EdicionDeRol } from './edicion-de-rol';

const LARGO_MAXIMO_DEL_NOMBRE = 60;
const ACCIONES_EN_BLOQUE = ['ver', 'exportar'];

type Permiso = GrupoPermisos['permisos'][number];

const coincide = (textos: string[], buscado: string) => textos.some((t) => normalizarTexto(t).includes(buscado));

/**
 * Los grupos que quedan al buscar. Cada palabra escrita debe estar en la descripción, la clave o el nombre del módulo,
 * sin distinguir tildes ni mayúsculas («ver planilla» encuentra lo que se ve de Planilla).
 */
export function filtrarCatalogo(catalogo: GrupoPermisos[], busqueda: string): GrupoPermisos[] {
  const palabras = normalizarTexto(busqueda).split(/\s+/).filter(Boolean);
  if (!palabras.length) return catalogo;
  return catalogo
    .map((grupo) => ({
      ...grupo,
      permisos: grupo.permisos.filter((p) =>
        palabras.every((palabra) => coincide([p.descripcion, p.clave, grupo.nombre], palabra)),
      ),
    }))
    .filter((grupo) => grupo.permisos.length > 0);
}

/** Si «Marcar ver y exportar» lo toma: nunca los reservados (el servidor dice cuáles), que se marcan a mano. */
export const seMarcaEnBloque = ({ clave, reservado }: Permiso): boolean =>
  !reservado && ACCIONES_EN_BLOQUE.includes(clave.split('.').at(-1) ?? '');

/** Lo ya marcado más los de ver y exportar de lo mostrado; solo suma. */
export function marcarVerYExportar(marcados: string[], mostrados: GrupoPermisos[]): string[] {
  const nuevos = mostrados.flatMap((g) => g.permisos.filter(seMarcaEnBloque).map((p) => p.clave));
  return [...new Set([...marcados, ...nuevos])];
}

/**
 * Un rol nuevo con lo de otro. Lleva solo los permisos que el catálogo ofrece hoy a quien copia, es decir, los que
 * podría marcar a mano.
 */
export function copiaDeRol(rol: Rol, catalogo: GrupoPermisos[]): EdicionDeRol {
  const ofrecidos = new Set(catalogo.flatMap((g) => g.permisos.map((p) => p.clave)));
  const permisos = rol.permisos.filter((clave) => ofrecidos.has(clave));
  return {
    abierta: true,
    sinCopiar: rol.permisos.length - permisos.length,
    rolId: null,
    copiaDe: rol.nombre,
    nombre: `Copia de ${rol.nombre}`.slice(0, LARGO_MAXIMO_DEL_NOMBRE),
    descripcion: rol.descripcion ?? '',
    accesoTotal: rol.accesoTotal,
    permisos,
  };
}
