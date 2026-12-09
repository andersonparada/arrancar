import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ProductoSanitarioDto } from '../aplicacion/dto/producto-sanitario.dto.js';
import type { ConsultasProductosSanitarios } from '../aplicacion/puertos/consultas-productos-sanitarios.js';
import type { RepositorioProductosSanitarios } from '../aplicacion/puertos/repositorio-productos-sanitarios.js';
import type { ProductoSanitario, ProductoSanitarioId } from '../dominio/producto-sanitario.js';

function aDto(productoSanitario: ProductoSanitario): ProductoSanitarioDto {
  const { id, empresaId, ...datos } = productoSanitario.instantanea();
  return { ...datos, id: id.valor, articuloNombre: null };
}

/** Guarda los productos sanitarios en memoria y responde tanto de repositorio como de consultas. */
export class ProductosSanitariosEnMemoria implements RepositorioProductosSanitarios, ConsultasProductosSanitarios {
  private readonly registros = new Map<string, ProductoSanitario>();

  async buscar(id: ProductoSanitarioId): Promise<ProductoSanitario | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(productoSanitario: ProductoSanitario): Promise<void> {
    this.registros.set(productoSanitario.id.valor, productoSanitario);
  }

  async guardar(productoSanitario: ProductoSanitario): Promise<void> {
    this.registros.set(productoSanitario.id.valor, productoSanitario);
  }

  async eliminar(productoSanitario: ProductoSanitario): Promise<void> {
    this.registros.delete(productoSanitario.id.valor);
  }

  async listar(): Promise<ProductoSanitarioDto[]> {
    const porNombre = (a: ProductoSanitarioDto, b: ProductoSanitarioDto) =>
      String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(productoSanitarioId: string): Promise<ProductoSanitarioDto> {
    const productoSanitario = this.registros.get(productoSanitarioId);
    if (!productoSanitario) throw new RecursoNoEncontrado('El producto sanitario');
    return aDto(productoSanitario);
  }
}
