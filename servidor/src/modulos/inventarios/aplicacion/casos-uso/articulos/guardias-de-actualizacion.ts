import { ArticuloEnConteoEnCurso } from '../../../dominio/errores-de-conteo.js';
import { ArticuloConExistencias, UnidadBaseFija } from '../../../dominio/errores.js';
import type { ArticuloDto, SolicitudDeArticulo } from '../../dto/articulo.dto.js';
import type { ConsultasDeUsoDelKardex } from '../../puertos/consultas-de-uso-del-kardex.js';

interface Cambio {
  anterior: ArticuloDto;
  solicitud: SolicitudDeArticulo;
}

/**
 * Lo que el kardex impide cambiar de un artículo.
 * @throws UnidadBaseFija si tiene movimientos y cambia su unidad base o si maneja lotes.
 * @throws ArticuloConExistencias si tiene existencias y se inactiva.
 * @throws ArticuloEnConteoEnCurso si está en un conteo físico en curso y se inactiva.
 */
export async function exigirCambioPermitido(uso: ConsultasDeUsoDelKardex, { anterior, solicitud }: Cambio) {
  const cambiaLaForma =
    anterior.unidadBaseId !== solicitud.unidadBaseId || anterior.manejaLotes !== solicitud.manejaLotes;
  if (cambiaLaForma && (await uso.articuloConMovimientos(anterior.id))) throw new UnidadBaseFija();
  if (anterior.activo && !solicitud.activo) await exigirInactivable(uso, anterior.id);
}

async function exigirInactivable(uso: ConsultasDeUsoDelKardex, articuloId: string): Promise<void> {
  if (await uso.articuloConExistencias(articuloId)) throw new ArticuloConExistencias();
  if (await uso.articuloEnConteoEnCurso(articuloId)) throw new ArticuloEnConteoEnCurso();
}
