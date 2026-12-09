import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { TipoDeLaborDto } from '../aplicacion/dto/tipo-de-labor.dto.js';
import type { ConsultasTiposDeLabor } from '../aplicacion/puertos/consultas-tipos-de-labor.js';
import type { RepositorioTiposDeLabor } from '../aplicacion/puertos/repositorio-tipos-de-labor.js';
import type { TipoDeLabor, TipoDeLaborId } from '../dominio/tipo-de-labor.js';

function aDto(tipoDeLabor: TipoDeLabor): TipoDeLaborDto {
  const { id, empresaId, ...datos } = tipoDeLabor.instantanea();
  return { ...datos, id: id.valor, rubroNombre: null };
}

/** Guarda los tipos de labor en memoria y responde tanto de repositorio como de consultas. */
export class TiposDeLaborEnMemoria implements RepositorioTiposDeLabor, ConsultasTiposDeLabor {
  private readonly registros = new Map<string, TipoDeLabor>();

  private readonly enUsoIds = new Set<string>();

  /** Simula que otros registros dependen del tipo de labor. */
  marcarEnUso(id: string): void {
    this.enUsoIds.add(id);
  }

  async buscar(id: TipoDeLaborId): Promise<TipoDeLabor | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(tipoDeLabor: TipoDeLabor): Promise<void> {
    this.registros.set(tipoDeLabor.id.valor, tipoDeLabor);
  }

  async guardar(tipoDeLabor: TipoDeLabor): Promise<void> {
    this.registros.set(tipoDeLabor.id.valor, tipoDeLabor);
  }

  async listar(): Promise<TipoDeLaborDto[]> {
    const porNombre = (a: TipoDeLaborDto, b: TipoDeLaborDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(tipoDeLaborId: string): Promise<TipoDeLaborDto> {
    const tipoDeLabor = this.registros.get(tipoDeLaborId);
    if (!tipoDeLabor) throw new RecursoNoEncontrado('El tipo de labor');
    return aDto(tipoDeLabor);
  }

  /** En memoria, todo lo elegido existe. */
  exigirReferencias(): Promise<void> {
    return Promise.resolve();
  }

  async eliminar(id: TipoDeLaborId): Promise<void> {
    this.registros.delete(id.valor);
  }

  async enUso(id: TipoDeLaborId): Promise<boolean> {
    return this.enUsoIds.has(id.valor);
  }
}
