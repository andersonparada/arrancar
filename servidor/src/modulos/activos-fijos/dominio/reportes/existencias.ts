import type { EstadoDeActivo, TipoDeRegistro } from '../tipos-de-activo.js';

/** Lo que las existencias necesitan de cada activo (o grupo de unidades) que no está dado de baja. */
export interface ActivoParaExistencias {
  claseId: string;
  claseNombre: string;
  codigo: string;
  descripcion: string;
  marca: string | null;
  modelo: string | null;
  numeroDeSerie: string | null;
  tipoDeRegistro: TipoDeRegistro;
  estado: EstadoDeActivo;
  cantidad: number;
  enBodega: boolean;
  altaConjuntaId: string | null;
  costoCentavos: number;
  valorEnLibrosCentavos: number;
}

/** Una línea del «stock» de bienes de uso: las unidades de una clase, descripción, marca y modelo (o alta conjunta). */
export interface GrupoDeExistencias {
  claseId: string;
  claseNombre: string;
  descripcion: string;
  marca: string | null;
  modelo: string | null;
  tipoDeRegistro: TipoDeRegistro;
  altaConjuntaId: string | null;
  unidadesTotales: number;
  enBodega: number;
  entregadas: number;
  enConstruccion: number;
  /** Alguna unidad del grupo no tiene número de serie. */
  conUnidadesSinSerie: boolean;
  costoCentavos: number;
  valorEnLibrosCentavos: number;
}

const llaveDe = (activo: ActivoParaExistencias): string =>
  [
    activo.claseId,
    activo.tipoDeRegistro,
    activo.altaConjuntaId ?? [activo.descripcion, activo.marca ?? '', activo.modelo ?? ''].join('|').toLowerCase(),
  ].join('#');

function nuevoGrupo(activo: ActivoParaExistencias): GrupoDeExistencias {
  const { claseId, claseNombre, descripcion, marca, modelo, tipoDeRegistro, altaConjuntaId } = activo;
  return {
    ...{ claseId, claseNombre, descripcion, marca, modelo, tipoDeRegistro, altaConjuntaId },
    ...{ unidadesTotales: 0, enBodega: 0, entregadas: 0, enConstruccion: 0, conUnidadesSinSerie: false },
    ...{ costoCentavos: 0, valorEnLibrosCentavos: 0 },
  };
}

/** Dónde están las unidades del activo: en construcción, en la bodega o entregadas. */
function ubicacionDe(activo: ActivoParaExistencias): 'enConstruccion' | 'enBodega' | 'entregadas' {
  if (activo.estado === 'en_construccion') return 'enConstruccion';
  return activo.enBodega ? 'enBodega' : 'entregadas';
}

function sumarAlGrupo(grupo: GrupoDeExistencias, activo: ActivoParaExistencias): void {
  grupo.unidadesTotales += activo.cantidad;
  grupo[ubicacionDe(activo)] += activo.cantidad;
  grupo.conUnidadesSinSerie ||= !activo.numeroDeSerie;
  grupo.costoCentavos += activo.costoCentavos;
  grupo.valorEnLibrosCentavos += activo.valorEnLibrosCentavos;
}

/**
 * El «stock» de bienes de uso: agrupa los activos que no están dados de baja por clase y tipo de registro, y dentro por
 * alta conjunta o por descripción, marca y modelo. Suma `cantidad`, no filas: 50 sillas son 50 aunque estén en tres
 * activos tras dividir el grupo.
 */
export function agruparExistencias(activos: readonly ActivoParaExistencias[]): GrupoDeExistencias[] {
  const grupos = new Map<string, GrupoDeExistencias>();
  for (const activo of activos) {
    if (activo.estado === 'dado_de_baja') continue;
    const llave = llaveDe(activo);
    const grupo = grupos.get(llave) ?? nuevoGrupo(activo);
    sumarAlGrupo(grupo, activo);
    grupos.set(llave, grupo);
  }
  return [...grupos.values()].sort(
    (a, b) => a.claseNombre.localeCompare(b.claseNombre, 'es') || a.descripcion.localeCompare(b.descripcion, 'es'),
  );
}
