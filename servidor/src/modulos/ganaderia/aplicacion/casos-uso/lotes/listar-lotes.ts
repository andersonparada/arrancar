import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avanceDelLote } from '../../../dominio/avance-de-peso.js';
import type { LoteDto, LoteEnListaDto } from '../../dto/lote.dto.js';
import type { FiltroDeLotes } from '../../puertos/consultas-lotes.js';
import type { PesosPorId } from '../../puertos/pesos-recientes.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';

const conAvance = (lote: LoteDto, pesos: PesosPorId): LoteEnListaDto => {
  const { fecha, pesoKg, ...resto } = avanceDelLote(pesos[lote.id] ?? [], lote);
  return { ...lote, avance: { ...resto, pesoPromedioKg: pesoKg, fechaDelUltimoPeso: fecha } };
};

/** Los lotes de las fincas que el operador ve, ordenados por nombre, cada uno con su avance contra el plan. */
export class ListarLotes {
  constructor(private readonly dependencias: Pick<DependenciasDeLotes, 'unidadDeTrabajo' | 'consultas' | 'pesos'>) {}

  ejecutar(operador: Operador, filtro: FiltroDeLotes = {}): Promise<LoteEnListaDto[]> {
    const { unidadDeTrabajo, consultas, pesos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lotes = await consultas.listar(filtro);
      const recientes = await pesos.deLosLotes(lotes.map((lote) => lote.id));
      return lotes.map((lote) => conAvance(lote, recientes));
    });
  }
}
