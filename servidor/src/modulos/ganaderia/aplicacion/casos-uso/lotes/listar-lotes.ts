import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avanceDelLote } from '../../../dominio/avance-de-peso.js';
import type { LoteConAvanceDto, LoteDto, LoteEnListaDto } from '../../dto/lote.dto.js';
import type { FiltroDeLotes } from '../../puertos/consultas-lotes.js';
import type { PesosPorId } from '../../puertos/pesos-recientes.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';

type Necesarias = Pick<DependenciasDeLotes, 'unidadDeTrabajo' | 'consultas' | 'pesos' | 'permisos'>;

const conAvance = (lote: LoteDto, pesos: PesosPorId): LoteConAvanceDto => {
  const { fecha, pesoKg, ...resto } = avanceDelLote(pesos[lote.id] ?? [], lote);
  return { ...lote, avance: { ...resto, pesoPromedioKg: pesoKg, fechaDelUltimoPeso: fecha } };
};

/**
 * Los lotes de las fincas que el operador ve, ordenados por nombre. Su avance contra el plan sale de los pesajes: solo
 * con `ganaderia.pesajes.ver`; sin él va nulo y ni se leen.
 */
export class ListarLotes {
  constructor(private readonly dependencias: Necesarias) {}

  ejecutar(operador: Operador, filtro: FiltroDeLotes = {}): Promise<LoteEnListaDto[]> {
    const { unidadDeTrabajo, consultas, permisos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lotes = await consultas.listar(filtro);
      if (await permisos.tiene(operador, 'ganaderia.pesajes.ver')) return this.conAvances(lotes);
      return lotes.map((lote) => ({ ...lote, avance: null }));
    });
  }

  private async conAvances(lotes: LoteDto[]): Promise<LoteEnListaDto[]> {
    const recientes = await this.dependencias.pesos.deLosLotes(lotes.map((lote) => lote.id));
    return lotes.map((lote) => conAvance(lote, recientes));
  }
}
