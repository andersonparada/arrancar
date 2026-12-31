import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { RecetaNoEsPorLote, RecetaSinVersionEnLaFecha } from '../../../dominio/errores-de-orden.js';
import { exigirActiva } from '../../../dominio/receta.js';
import type { RecetaDto, VersionDto } from '../../dto/receta.dto.js';
import type { SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';

export interface RecetaDelLote {
  receta: RecetaDto;
  version: VersionDto;
}

/** La versión publicada de una receta activa por lote que rige en esa fecha. */
export function versionParaLote(receta: RecetaDto, fecha: string): VersionDto {
  exigirActiva(receta);
  if (receta.seHace !== 'por_lote') throw new RecetaNoEsPorLote();
  const [version] = receta.versiones
    .filter((v) => v.estado === 'publicada' && v.vigenteDesde! <= fecha)
    .sort((a, b) => b.vigenteDesde!.localeCompare(a.vigenteDesde!));
  if (!version) throw new RecetaSinVersionEnLaFecha();
  return version;
}

/** La versión publicada que rige en la fecha del lote, y que las dos bodegas se vean. */
export async function prepararReceta(
  { recetas, consultas }: DependenciasDeOrdenes,
  solicitud: SolicitudDeOrden,
): Promise<RecetaDelLote> {
  const receta = await recetas.obtener(solicitud.recetaId);
  const version = versionParaLote(receta, solicitud.fecha);
  for (const bodegaId of [solicitud.bodegaDeInsumosId, solicitud.bodegaDeProductoId]) {
    if ((await consultas.nombreDeBodega(bodegaId)) === null) throw new RecursoNoEncontrado('La bodega');
  }
  return { receta, version };
}
