import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import { exigirSinPasosSinRetiro } from '../../../dominio/pasos-y-retiros.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import { paresCubiertos } from './pares-cubiertos.js';

/** Un retiro que se quiere dejar en un lote desde un día, y el libro vigente de ese lote. */
export interface RetiroEnElLote {
  libro: readonly PropiedadesDeMovimiento[];
  codigo: string;
  desde: string;
  /** Nulo: no hay retiro de esa clase y no se revisa nada. */
  hasta: string | null;
  deQue: 'carne' | 'huevos';
}

/** @throws PasoSinRetiro si del lote ya salieron a otro lote cabezas que tenían que llevárselo. */
export async function exigirQueNadaSeHayaIdoSinRetiro(
  movimientos: Pick<RepositorioMovimientosDeLote, 'delPar'>,
  { libro, codigo, desde, hasta, deQue }: RetiroEnElLote,
): Promise<void> {
  if (!hasta) return;
  const periodo = { desde, hasta, deQue };
  const cubiertos = await paresCubiertos(movimientos, libro, periodo);
  exigirSinPasosSinRetiro(libro, { ...periodo, codigo, cubiertos });
}
