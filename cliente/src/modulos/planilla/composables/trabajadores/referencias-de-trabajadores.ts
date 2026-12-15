import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { NombresDeReferencia } from './detalles-de-trabajador';

interface Referenciable {
  id: string;
  nombre: string;
  activo: boolean;
}

/**
 * Las opciones de un selector por nombre: solo las activas y, si ya hay una elegida que se inactivó, esa también (para
 * que el selector no la muestre vacía ni se pierda al guardar). Empieza con «Elija una opción».
 */
export function opcionesActivas(registros: Referenciable[], elegidoId: string | null): OpcionDeRegistro[] {
  const visibles = registros
    .filter((registro) => registro.activo || registro.id === elegidoId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((registro) => ({
      valor: registro.id,
      texto: registro.activo ? registro.nombre : `${registro.nombre} (inactivo)`,
    }));
  return [{ valor: null, texto: 'Elija una opción' }, ...visibles];
}

/** El nombre de cada registro por su id, para mostrar la ficha sin pedir cada uno por separado. */
export const nombresPorId = (registros: Array<{ id: string; nombre: string }>): Map<string, string> =>
  new Map(registros.map((registro) => [registro.id, registro.nombre]));

/** Los nombres de las listas que ya se trajeron. */
export function nombresDeReferencia(
  listas: { localidades: Referenciable[]; grupos: Referenciable[] },
  vecindad: string | null,
): NombresDeReferencia {
  return { localidades: nombresPorId(listas.localidades), grupos: nombresPorId(listas.grupos), vecindad };
}

/** «Municipio, Departamento» a partir de los dos nombres; si falta alguno, el que haya. */
export const textoDeVecindad = (municipio: string | null, departamento: string | null): string | null =>
  [municipio, departamento].filter((parte) => parte).join(', ') || null;

interface GrupoParaSugerir {
  id: string;
  activo: boolean;
  periodicidad: string;
  localidadId: string | null;
}

/** Los grupos que admiten la localidad: los de cualquier localidad y los propios de ella. Sin localidad, todos. */
export const gruposParaLaLocalidad = <G extends GrupoParaSugerir>(grupos: G[], localidadId: string | null): G[] =>
  grupos.filter((grupo) => localidadId === null || grupo.localidadId === null || grupo.localidadId === localidadId);

/**
 * El grupo que conviene proponer para un puesto: el único activo que se paga con su misma periodicidad y admite la
 * localidad. Si hay varios o ninguno no se propone nada: elegir es del usuario.
 */
export function grupoSugerido(
  grupos: GrupoParaSugerir[],
  contexto: { periodicidad: string; localidadId: string | null },
): string | null {
  const candidatos = gruposParaLaLocalidad(grupos, contexto.localidadId).filter(
    (grupo) => grupo.activo && grupo.periodicidad === contexto.periodicidad,
  );
  return candidatos.length === 1 ? (candidatos[0]?.id ?? null) : null;
}
