import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ProductoDeCultivoDto } from '../aplicacion/dto/producto-de-cultivo.dto.js';
import type {
  CatalogoParaProductos,
  ConsultasDeProductosDeCultivo,
  RepositorioProductosDeCultivo,
} from '../aplicacion/puertos/productos-de-cultivo.js';
import type { ArticuloDeProducto, DatosDeProducto } from '../dominio/productos-de-cultivo.js';

/** Guarda los productos en memoria y responde de repositorio, consultas y catálogo. */
export class ProductosDeCultivoEnMemoria
  implements RepositorioProductosDeCultivo, ConsultasDeProductosDeCultivo, CatalogoParaProductos
{
  private productos: DatosDeProducto[] = [];

  constructor(
    private readonly cultivosExistentes: readonly string[],
    private readonly articulosExistentes: readonly ArticuloDeProducto[],
    private readonly destinosExistentes: readonly string[] = [],
  ) {}

  async reemplazar(_cultivoId: string, _empresaId: string, productos: readonly DatosDeProducto[]) {
    this.productos = [...productos];
  }

  async listar(cultivoId: string): Promise<ProductoDeCultivoDto[]> {
    if (!this.cultivosExistentes.includes(cultivoId)) throw new RecursoNoEncontrado('El cultivo');
    return this.productos.map((producto, indice) => ({
      ...producto,
      id: String(indice),
      articuloNombre: this.articulosExistentes.find((a) => a.id === producto.articuloId)?.nombre ?? '',
      unidadBaseNombre: 'quintal',
      destinoNombre: producto.destinoId,
    }));
  }

  async listarTodos() {
    const porCultivo = await Promise.all(
      this.cultivosExistentes.map(async (cultivoId) =>
        (await this.listar(cultivoId)).map((producto) => ({ ...producto, cultivoId, cultivoNombre: cultivoId })),
      ),
    );
    return porCultivo.flat();
  }

  async cultivosConDestino() {
    return this.productos.some((producto) => producto.destinoId !== null) ? [...this.cultivosExistentes] : [];
  }

  async articulos(ids: readonly string[]) {
    return this.articulosExistentes.filter((articulo) => ids.includes(articulo.id));
  }

  async exigirDestinos(ids: readonly string[]) {
    if (ids.some((id) => !this.destinosExistentes.includes(id))) throw new RecursoNoEncontrado('El destino');
  }
}
