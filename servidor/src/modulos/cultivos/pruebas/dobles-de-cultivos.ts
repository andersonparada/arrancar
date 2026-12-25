import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { CultivoDto } from '../aplicacion/dto/cultivo.dto.js';
import type { ConsultasCultivos } from '../aplicacion/puertos/consultas-cultivos.js';
import type { RepositorioCultivos } from '../aplicacion/puertos/repositorio-cultivos.js';
import type { Cultivo, CultivoId } from '../dominio/cultivo.js';
import { clasesDeCicloDelCultivo } from '../dominio/reglas-de-clase.js';

function aDto(cultivo: Cultivo): CultivoDto {
  const { id, empresaId, ...datos } = cultivo.instantanea();
  return { ...datos, id: id.valor, clasesDeCiclo: clasesDeCicloDelCultivo(datos) };
}

/** Guarda los cultivos en memoria y responde tanto de repositorio como de consultas. */
export class CultivosEnMemoria implements RepositorioCultivos, ConsultasCultivos {
  private readonly registros = new Map<string, Cultivo>();

  private readonly enUsoIds = new Set<string>();

  /** Simula que otros registros dependen del cultivo. */
  marcarEnUso(id: string): void {
    this.enUsoIds.add(id);
  }

  async buscar(id: CultivoId): Promise<Cultivo | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(cultivo: Cultivo): Promise<void> {
    this.registros.set(cultivo.id.valor, cultivo);
  }

  async guardar(cultivo: Cultivo): Promise<void> {
    this.registros.set(cultivo.id.valor, cultivo);
  }

  async listar(): Promise<CultivoDto[]> {
    const porNombre = (a: CultivoDto, b: CultivoDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(cultivoId: string): Promise<CultivoDto> {
    const cultivo = this.registros.get(cultivoId);
    if (!cultivo) throw new RecursoNoEncontrado('El cultivo');
    return aDto(cultivo);
  }

  async eliminar(id: CultivoId): Promise<void> {
    this.registros.delete(id.valor);
  }

  async enUso(id: CultivoId): Promise<boolean> {
    return this.enUsoIds.has(id.valor);
  }
}
