import { RequiereInventarios } from '../dominio/errores-de-descarga.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ProductoDto } from '../aplicacion/dto/producto.dto.js';
import type { ConsultasProductos } from '../aplicacion/puertos/consultas-productos.js';
import type {
  ArticuloReferido,
  ProductoReferido,
  ReferenciasDeProducto,
} from '../aplicacion/puertos/referencias-de-producto.js';
import type { RepositorioProductos } from '../aplicacion/puertos/repositorio-productos.js';
import type { Producto, ProductoId } from '../dominio/producto.js';

function aDto(producto: Producto, productos: ReadonlyMap<string, Producto>): ProductoDto {
  const { id, empresaId, componentes, ...datos } = producto.instantanea();
  return {
    ...datos,
    escenarioDeExencion: datos.escenarioDeExencion ?? null,
    id: id.valor,
    articuloNombre: null,
    conceptoDeIngresoNombre: null,
    componentes: componentes.map((c) => ({
      ...c,
      productoNombre: productos.get(c.productoId)?.instantanea().nombre ?? '',
    })),
  };
}

/** Guarda los productos en memoria y responde tanto de repositorio como de consultas. */
export class ProductosEnMemoria implements RepositorioProductos, ConsultasProductos {
  private readonly registros = new Map<string, Producto>();
  /** Productos con ventas, para probar lo que ya no cambia. */
  readonly conVentas = new Set<string>();

  async buscar(id: ProductoId): Promise<Producto | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async platillosDe(articuloId: string): Promise<Producto[]> {
    return [...this.registros.values()].filter((producto) => {
      const { tipo, articuloId: suyo } = producto.instantanea();
      return tipo === 'platillo' && suyo === articuloId;
    });
  }

  async agregar(producto: Producto): Promise<void> {
    this.registros.set(producto.id.valor, producto);
  }

  async guardar(producto: Producto): Promise<void> {
    this.registros.set(producto.id.valor, producto);
  }

  async eliminar(producto: Producto): Promise<void> {
    this.registros.delete(producto.id.valor);
  }

  async tieneVentas(id: ProductoId): Promise<boolean> {
    return this.conVentas.has(id.valor);
  }

  async listar(): Promise<ProductoDto[]> {
    const porNombre = (a: ProductoDto, b: ProductoDto) => a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map((p) => aDto(p, this.registros)).sort(porNombre);
  }

  async obtener(productoId: string): Promise<ProductoDto> {
    const producto = this.registros.get(productoId);
    if (!producto) throw new RecursoNoEncontrado('El producto');
    return aDto(producto, this.registros);
  }
}

/** Referencias en memoria: los artículos y conceptos que se den de alta, y los productos de `ProductosEnMemoria`. */
export class ReferenciasDeProductoEnMemoria implements ReferenciasDeProducto {
  readonly articulos = new Map<string, ArticuloReferido>();
  readonly conceptos = new Set<string>();
  /** Los nombres de artículos activos de la bodega. */
  readonly articulosActivos = new Set<string>();

  constructor(private readonly productosDeLaEmpresa: ProductosEnMemoria) {}

  async articulo(id: string): Promise<ArticuloReferido | null> {
    return this.articulos.get(id) ?? null;
  }

  async conceptoDeIngresoExiste(id: string): Promise<boolean> {
    return this.conceptos.has(id);
  }

  async articuloActivoConNombre(nombre: string): Promise<string | null> {
    const buscado = nombre.trim().toLowerCase();
    return [...this.articulosActivos].find((articulo) => articulo.toLowerCase() === buscado) ?? null;
  }

  async esComponenteDeCombo(id: string): Promise<boolean> {
    const lista = await this.productosDeLaEmpresa.listar();
    return lista.some((producto) => producto.componentes.some((componente) => componente.productoId === id));
  }

  async productos(ids: readonly string[]): Promise<ProductoReferido[]> {
    const lista = await this.productosDeLaEmpresa.listar();
    return lista
      .filter((producto) => ids.includes(producto.id))
      .map(({ id, tipo, precioAlVender }) => ({ id, tipo, precioAlVender }));
  }
}

/** Los módulos que la venta de mercadería necesita: activos salvo que la prueba los apague. */
export class ModulosDeProductosFijos {
  activos = true;

  async exigirActivos(): Promise<void> {
    if (!this.activos) throw new RequiereInventarios();
  }
}

/** Los artículos con receta «al momento de venderlo»; sin Recetas y producción queda vacía. */
export class RecetasAlMomentoFijas {
  readonly ids: string[] = [];

  async articulos(): Promise<string[]> {
    return this.ids;
  }
}
