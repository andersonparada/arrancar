import type { Especie } from '../dominio/especies.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { RazaDto } from '../aplicacion/dto/raza.dto.js';
import type { ConsultasRazas } from '../aplicacion/puertos/consultas-razas.js';
import type { RepositorioRazas } from '../aplicacion/puertos/repositorio-razas.js';
import type { Raza, RazaId } from '../dominio/raza.js';

function aDto(raza: Raza): RazaDto {
  const { id, empresaId, ...datos } = raza.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda las razas en memoria y responde tanto de repositorio como de consultas. */
export class RazasEnMemoria implements RepositorioRazas, ConsultasRazas {
  private readonly registros = new Map<string, Raza>();
  private readonly sembradas = new Set<Especie>();

  async buscar(id: RazaId): Promise<Raza | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(raza: Raza): Promise<void> {
    this.registros.set(raza.id.valor, raza);
  }

  async guardar(raza: Raza): Promise<void> {
    this.registros.set(raza.id.valor, raza);
  }

  async eliminar(raza: Raza): Promise<void> {
    this.registros.delete(raza.id.valor);
  }

  async especiesConRazas(): Promise<Especie[]> {
    return [...new Set([...this.registros.values()].map((raza) => raza.instantanea().especie))];
  }

  async sembrar(nuevas: readonly Raza[]): Promise<void> {
    for (const raza of nuevas) this.registros.set(raza.id.valor, raza);
  }

  async especiesSembradas(): Promise<Especie[]> {
    return [...this.sembradas];
  }

  async marcarSembradas(especies: readonly Especie[]): Promise<void> {
    for (const especie of especies) this.sembradas.add(especie);
  }

  async listar(): Promise<RazaDto[]> {
    const porNombre = (a: RazaDto, b: RazaDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(razaId: string): Promise<RazaDto> {
    const raza = this.registros.get(razaId);
    if (!raza) throw new RecursoNoEncontrado('La raza');
    return aDto(raza);
  }
}
