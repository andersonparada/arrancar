import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { RubroDto } from '../aplicacion/dto/rubro.dto.js';
import type { ConsultasRubros } from '../aplicacion/puertos/consultas-rubros.js';
import type { RepositorioRubros } from '../aplicacion/puertos/repositorio-rubros.js';
import type { Rubro, RubroId } from '../dominio/rubro.js';

function aDto(rubro: Rubro): RubroDto {
  const { id, empresaId, ...datos } = rubro.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda los rubros en memoria y responde tanto de repositorio como de consultas. */
export class RubrosEnMemoria implements RepositorioRubros, ConsultasRubros {
  private readonly registros = new Map<string, Rubro>();

  async buscar(id: RubroId): Promise<Rubro | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(rubro: Rubro): Promise<void> {
    this.registros.set(rubro.id.valor, rubro);
  }

  async guardar(rubro: Rubro): Promise<void> {
    this.registros.set(rubro.id.valor, rubro);
  }

  usados = new Set<string>();
  aprobados = new Set<string>();

  async bloquear(id: RubroId): Promise<Rubro | null> {
    return this.buscar(id);
  }

  async estaEnUnAprobado(id: RubroId): Promise<boolean> {
    return this.aprobados.has(id.valor);
  }

  async tieneRenglones(id: RubroId): Promise<boolean> {
    return this.usados.has(id.valor);
  }

  async listar(): Promise<RubroDto[]> {
    const porNombre = (a: RubroDto, b: RubroDto) => a.orden - b.orden || a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(rubroId: string): Promise<RubroDto> {
    const rubro = this.registros.get(rubroId);
    if (!rubro) throw new RecursoNoEncontrado('El rubro');
    return aDto(rubro);
  }
}
