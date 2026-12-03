import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { EstablecimientoDto } from '../aplicacion/dto/establecimiento.dto.js';
import type { ConsultasEstablecimientos } from '../aplicacion/puertos/consultas-establecimientos.js';
import type { RepositorioEstablecimientos } from '../aplicacion/puertos/repositorio-establecimientos.js';
import type { Establecimiento, EstablecimientoId } from '../dominio/establecimiento.js';

function aDto(establecimiento: Establecimiento): EstablecimientoDto {
  const { id, empresaId, ...datos } = establecimiento.instantanea();
  return { ...datos, id: id.valor, localidadNombre: 'Finca de prueba' };
}

/** Guarda los establecimientos en memoria y responde tanto de repositorio como de consultas. */
export class EstablecimientosEnMemoria implements RepositorioEstablecimientos, ConsultasEstablecimientos {
  private readonly registros = new Map<string, Establecimiento>();

  async buscar(id: EstablecimientoId): Promise<Establecimiento | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(establecimiento: Establecimiento): Promise<void> {
    this.registros.set(establecimiento.id.valor, establecimiento);
  }

  async guardar(establecimiento: Establecimiento): Promise<void> {
    this.registros.set(establecimiento.id.valor, establecimiento);
  }

  async eliminar(establecimiento: Establecimiento): Promise<void> {
    this.registros.delete(establecimiento.id.valor);
  }

  async listar(): Promise<EstablecimientoDto[]> {
    const porNombre = (a: EstablecimientoDto, b: EstablecimientoDto) => String(a.cue).localeCompare(String(b.cue));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(establecimientoId: string): Promise<EstablecimientoDto> {
    const establecimiento = this.registros.get(establecimientoId);
    if (!establecimiento) throw new RecursoNoEncontrado('El establecimiento');
    return aDto(establecimiento);
  }
}
