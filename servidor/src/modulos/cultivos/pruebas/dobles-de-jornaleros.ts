import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { valorDe } from '../../core/compartido/dominio/objeto-valor.js';
import type { JornaleroDto } from '../aplicacion/dto/jornalero.dto.js';
import type { ConsultasJornaleros } from '../aplicacion/puertos/consultas-jornaleros.js';
import type { RepositorioJornaleros } from '../aplicacion/puertos/repositorio-jornaleros.js';
import type { Jornalero, JornaleroId } from '../dominio/jornalero.js';

function aDto(jornalero: Jornalero): JornaleroDto {
  const { id, empresaId, ...datos } = jornalero.instantanea();
  return { ...datos, id: id.valor, dpi: valorDe(datos.dpi) };
}

/** Guarda los jornaleros en memoria y responde tanto de repositorio como de consultas. */
export class JornalerosEnMemoria implements RepositorioJornaleros, ConsultasJornaleros {
  private readonly registros = new Map<string, Jornalero>();

  private readonly enUsoIds = new Set<string>();

  /** Simula que otros registros dependen del jornalero. */
  marcarEnUso(id: string): void {
    this.enUsoIds.add(id);
  }

  async buscar(id: JornaleroId): Promise<Jornalero | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(jornalero: Jornalero): Promise<void> {
    this.registros.set(jornalero.id.valor, jornalero);
  }

  async guardar(jornalero: Jornalero): Promise<void> {
    this.registros.set(jornalero.id.valor, jornalero);
  }

  async listar(): Promise<JornaleroDto[]> {
    const porNombre = (a: JornaleroDto, b: JornaleroDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(jornaleroId: string): Promise<JornaleroDto> {
    const jornalero = this.registros.get(jornaleroId);
    if (!jornalero) throw new RecursoNoEncontrado('El jornalero');
    return aDto(jornalero);
  }

  async eliminar(id: JornaleroId): Promise<void> {
    this.registros.delete(id.valor);
  }

  async enUso(id: JornaleroId): Promise<boolean> {
    return this.enUsoIds.has(id.valor);
  }
}
