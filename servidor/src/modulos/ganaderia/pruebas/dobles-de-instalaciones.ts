import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { InstalacionDto } from '../aplicacion/dto/instalacion.dto.js';
import type { ConsultasInstalaciones } from '../aplicacion/puertos/consultas-instalaciones.js';
import type { RepositorioInstalaciones } from '../aplicacion/puertos/repositorio-instalaciones.js';
import type { Instalacion, InstalacionId, UsoDeInstalacion } from '../dominio/instalacion.js';

/** Guarda las instalaciones en memoria; los lotes que las usan los dice la prueba en `usos`. */
export class InstalacionesEnMemoria implements RepositorioInstalaciones, ConsultasInstalaciones {
  private readonly registros = new Map<string, Instalacion>();
  readonly usos = new Map<string, UsoDeInstalacion>();

  async buscar(id: InstalacionId | string): Promise<Instalacion | null> {
    return this.registros.get(typeof id === 'string' ? id : id.valor) ?? null;
  }

  async agregar(instalacion: Instalacion): Promise<void> {
    this.registros.set(instalacion.id.valor, instalacion);
  }

  async guardar(instalacion: Instalacion): Promise<void> {
    this.registros.set(instalacion.id.valor, instalacion);
  }

  async eliminar(instalacion: Instalacion): Promise<void> {
    this.registros.delete(instalacion.id.valor);
  }

  async listar(): Promise<InstalacionDto[]> {
    return [...this.registros.values()].map((i) => this.dto(i)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async obtener(instalacionId: string): Promise<InstalacionDto> {
    const instalacion = this.registros.get(instalacionId);
    if (!instalacion) throw new RecursoNoEncontrado('La instalación');
    return this.dto(instalacion);
  }

  async uso(instalacionId: string): Promise<UsoDeInstalacion> {
    return this.usos.get(instalacionId) ?? { lotes: 0, abiertos: 0 };
  }

  private dto(instalacion: Instalacion): InstalacionDto {
    const { id, empresaId, ...datos } = instalacion.instantanea();
    return { ...datos, id: id.valor, localidadNombre: 'Finca', cabezas: 0 };
  }
}
