import { ParcelaConCosechas } from '../../../dominio/errores-de-labores.js';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';

/**
 * Las parcelas que salen del ciclo no tienen cosechas, ni siquiera anuladas: la llave de la cosecha a la parcela del
 * ciclo lo impediría con un error de base de datos.
 * @throws ParcelaConCosechas con la primera parcela que las tenga.
 */
export async function exigirParcelasSinCosechas(
  referencias: ReferenciasDeSiembras,
  { cicloId, parcelaIds }: { cicloId: string; parcelaIds: readonly string[] },
): Promise<void> {
  const [primera] = await referencias.parcelasConCosechas(cicloId, parcelaIds);
  if (primera !== undefined) throw new ParcelaConCosechas(primera);
}
