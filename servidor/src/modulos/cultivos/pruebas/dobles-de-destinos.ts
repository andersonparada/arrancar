import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { DestinoDto } from '../aplicacion/dto/destino.dto.js';
import type { ConsultasDestinos } from '../aplicacion/puertos/consultas-destinos.js';
import type { RepositorioDestinos } from '../aplicacion/puertos/repositorio-destinos.js';
import type { Destino, DestinoId } from '../dominio/destino.js';

function aDto(destino: Destino): DestinoDto {
  const { id, empresaId, ...datos } = destino.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda los destinos en memoria y responde tanto de repositorio como de consultas. */
export class DestinosEnMemoria implements RepositorioDestinos, ConsultasDestinos {
  private readonly registros = new Map<string, Destino>();

  private readonly enUsoIds = new Set<string>();

  /** Simula que otros registros dependen del destino. */
  marcarEnUso(id: string): void {
    this.enUsoIds.add(id);
  }

  async buscar(id: DestinoId): Promise<Destino | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(destino: Destino): Promise<void> {
    this.registros.set(destino.id.valor, destino);
  }

  async guardar(destino: Destino): Promise<void> {
    this.registros.set(destino.id.valor, destino);
  }

  async listar(): Promise<DestinoDto[]> {
    const porNombre = (a: DestinoDto, b: DestinoDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(destinoId: string): Promise<DestinoDto> {
    const destino = this.registros.get(destinoId);
    if (!destino) throw new RecursoNoEncontrado('El destino');
    return aDto(destino);
  }

  async eliminar(id: DestinoId): Promise<void> {
    this.registros.delete(id.valor);
  }

  async enUso(id: DestinoId): Promise<boolean> {
    return this.enUsoIds.has(id.valor);
  }
}
