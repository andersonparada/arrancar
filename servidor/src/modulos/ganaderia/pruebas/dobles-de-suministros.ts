import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { FiltroDeSuministros, SuministroDto } from '../aplicacion/dto/suministro.dto.js';
import type { ConsultasSuministros } from '../aplicacion/puertos/consultas-suministros.js';
import type { RepositorioSuministros } from '../aplicacion/puertos/repositorio-suministros.js';
import type { Suministro, SuministroId } from '../dominio/suministro.js';

/** Los suministros de la prueba, en un mapa. */
export class SuministrosEnMemoria implements RepositorioSuministros, ConsultasSuministros {
  private readonly registros = new Map<string, Suministro>();

  get cantidad(): number {
    return this.registros.size;
  }

  async buscar(id: SuministroId): Promise<Suministro | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(suministro: Suministro): Promise<void> {
    this.registros.set(suministro.id.valor, suministro);
  }

  async guardarAnulacion(suministro: Suministro): Promise<void> {
    this.registros.set(suministro.id.valor, suministro);
  }

  async obtener(suministroId: string): Promise<SuministroDto> {
    const suministro = this.registros.get(suministroId);
    if (!suministro) throw new RecursoNoEncontrado('El suministro');
    return this.dto(suministro);
  }

  async listar({ loteId, articuloId }: FiltroDeSuministros): Promise<SuministroDto[]> {
    return [...this.registros.values()]
      .map((s) => this.dto(s))
      .filter((s) => (!loteId || s.loteId === loteId) && (!articuloId || s.articuloId === articuloId))
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  private dto(suministro: Suministro): SuministroDto {
    const { id, empresaId, anuladoEn, anuladoPor, ...datos } = suministro.instantanea();
    return {
      ...datos,
      id: id.valor,
      loteCodigo: 'L-1',
      articuloCodigo: 'A-1',
      articuloNombre: 'Concentrado',
      anuladoEn: anuladoEn?.toISOString() ?? null,
    };
  }
}
