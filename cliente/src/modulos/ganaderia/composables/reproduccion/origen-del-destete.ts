import type { LoteEnLista } from '../../servicios/lotes.api';
import { lotesPorCabezas } from '../cabezas/lotes-por-cabezas';
import type { EdicionDeDesteteDeCamada } from './edicion-de-destete-de-camada';
import { loteUnico, lotesParaLaCamada, type FincaYDueno } from './lotes-de-camada';

/** Se cerró, o el usuario no lo puede ver: no es lo mismo y no se dice como si lo fuera. */
export type OrigenFalta = 'cerrado' | 'sin_acceso';

/** Cómo se le dice al operador por qué no sale el lote donde nacieron. */
export const TEXTOS_DE_ORIGEN_QUE_FALTA: Record<OrigenFalta, string> = {
  cerrado: 'El lote donde nacieron ya está cerrado.',
  sin_acceso: 'No tiene acceso al lote donde nacieron.',
};

/**
 * De qué lotes pueden salir: los de cerdos de la finca y del dueño de la cerda, y siempre el de la camada, que ya se
 * revisó al nacer. Sin conocer a la cerda, solo este.
 */
export function origenesDelDestete({
  lotes,
  cerda,
  camada,
}: Pick<EdicionDeDesteteDeCamada, 'lotes' | 'cerda' | 'camada'>) {
  const deLaCerda = new Set(cerda ? lotesParaLaCamada(cerda, lotes).map((lote) => lote.id) : []);
  return lotesPorCabezas(lotes).filter(
    (lote) =>
      lote.especie === 'porcino' &&
      (deLaCerda.has(lote.id) || (lote.id === camada?.loteId && (!cerda || lote.localidadId === cerda.localidadId))),
  );
}

/**
 * Lo que cambia al llegar los lotes abiertos y la cerda. Si el lote de la camada no está entre ellos se dice por qué;
 * si se cerró, se propone el único que haya (o ninguno, para que se elija). Si no se puede ver, no se propone otro.
 */
export function alTraerLosLotes(
  edicion: EdicionDeDesteteDeCamada,
  traido: { lotes: LoteEnLista[]; cerda: FincaYDueno | null; falta: OrigenFalta },
) {
  const { lotes, cerda, falta } = traido;
  const { camada, loteDeOrigenId, loteDeDestinoId } = edicion;
  const origenes = origenesDelDestete({ lotes, cerda, camada });
  if (!camada || origenes.some((lote) => lote.id === camada.loteId))
    return { lotes, cerda, origenFalta: null, loteDeOrigenId, loteDeDestinoId };
  const origen = falta === 'cerrado' ? loteUnico(origenes) : null;
  const destino = lotes.some((lote) => lote.id === loteDeDestinoId) ? loteDeDestinoId : origen;
  return { lotes, cerda, origenFalta: falta, loteDeOrigenId: origen, loteDeDestinoId: destino };
}
