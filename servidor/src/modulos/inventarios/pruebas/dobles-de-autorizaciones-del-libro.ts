import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { AutorizacionDelLibroDto } from '../aplicacion/dto/autorizacion-del-libro.dto.js';
import type { ConsultasAutorizacionesDelLibro } from '../aplicacion/puertos/consultas-autorizaciones-del-libro.js';
import type { RepositorioAutorizacionesDelLibro } from '../aplicacion/puertos/repositorio-autorizaciones-del-libro.js';
import type { AutorizacionDelLibro, AutorizacionDelLibroId } from '../dominio/autorizacion-del-libro.js';

function aDto(autorizacionDelLibro: AutorizacionDelLibro): AutorizacionDelLibroDto {
  const { id, empresaId, ...datos } = autorizacionDelLibro.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda las autorizaciones del libro en memoria y responde tanto de repositorio como de consultas. */
export class AutorizacionesDelLibroEnMemoria
  implements RepositorioAutorizacionesDelLibro, ConsultasAutorizacionesDelLibro
{
  private readonly registros = new Map<string, AutorizacionDelLibro>();

  async buscar(id: AutorizacionDelLibroId): Promise<AutorizacionDelLibro | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    this.registros.set(autorizacionDelLibro.id.valor, autorizacionDelLibro);
  }

  async guardar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    this.registros.set(autorizacionDelLibro.id.valor, autorizacionDelLibro);
  }

  async eliminar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    this.registros.delete(autorizacionDelLibro.id.valor);
  }

  async listar(): Promise<AutorizacionDelLibroDto[]> {
    const porNombre = (a: AutorizacionDelLibroDto, b: AutorizacionDelLibroDto) =>
      String(a.numeroDeAutorizacion).localeCompare(String(b.numeroDeAutorizacion));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(autorizacionDelLibroId: string): Promise<AutorizacionDelLibroDto> {
    const autorizacionDelLibro = this.registros.get(autorizacionDelLibroId);
    if (!autorizacionDelLibro) throw new RecursoNoEncontrado('La autorización del libro');
    return aDto(autorizacionDelLibro);
  }
}
