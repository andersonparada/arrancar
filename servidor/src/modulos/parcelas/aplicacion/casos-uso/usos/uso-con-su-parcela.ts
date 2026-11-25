import type { Parcela } from '../../../dominio/parcela.js';
import type { UsoDto } from '../../dto/uso.dto.js';
import { parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

/**
 * El período de uso y su parcela, ya bloqueada. El período se lee otra vez después de bloquear: si otra operación lo
 * cambió mientras esperaba, se ve como quedó.
 * @throws RecursoNoEncontrado si no existe o el operador no ve su parcela.
 */
export async function usoConSuParcela(
  dependencias: Pick<DependenciasDeParcelas, 'repositorio' | 'consultasDeUsos'>,
  usoId: string,
): Promise<{ parcela: Parcela; uso: UsoDto }> {
  const { repositorio, consultasDeUsos } = dependencias;
  const visto = await consultasDeUsos.obtener(usoId);
  const parcela = await parcelaExistente(repositorio, visto.parcelaId);
  return { parcela, uso: await consultasDeUsos.obtener(usoId) };
}
