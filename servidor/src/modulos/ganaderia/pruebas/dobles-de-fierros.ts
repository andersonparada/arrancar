import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { FierroDto } from '../aplicacion/dto/fierro.dto.js';
import type { ConsultasFierros } from '../aplicacion/puertos/consultas-fierros.js';
import type { RepositorioFierros } from '../aplicacion/puertos/repositorio-fierros.js';
import type { Fierro, FierroId } from '../dominio/fierro.js';

function aDto(fierro: Fierro): FierroDto {
  const { id, empresaId, ...datos } = fierro.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda los fierros en memoria y responde tanto de repositorio como de consultas. */
export class FierrosEnMemoria implements RepositorioFierros, ConsultasFierros {
  private readonly registros = new Map<string, Fierro>();

  async buscar(id: FierroId): Promise<Fierro | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarBloqueando(id: FierroId): Promise<Fierro | null> {
    return this.buscar(id);
  }

  async agregar(fierro: Fierro): Promise<void> {
    this.registros.set(fierro.id.valor, fierro);
  }

  async guardar(fierro: Fierro): Promise<void> {
    this.registros.set(fierro.id.valor, fierro);
  }

  async eliminar(fierro: Fierro): Promise<void> {
    this.registros.delete(fierro.id.valor);
  }

  async listar(): Promise<FierroDto[]> {
    const porNombre = (a: FierroDto, b: FierroDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(fierroId: string): Promise<FierroDto> {
    const fierro = this.registros.get(fierroId);
    if (!fierro) throw new RecursoNoEncontrado('El fierro');
    return aDto(fierro);
  }
}
