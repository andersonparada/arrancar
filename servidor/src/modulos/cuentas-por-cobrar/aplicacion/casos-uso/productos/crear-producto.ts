import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Producto } from '../../../dominio/producto.js';
import { datosDeProducto } from '../../datos-de-producto.js';
import type { ProductoDto, SolicitudDeProducto } from '../../dto/producto.dto.js';
import { verificarReferencias, type DependenciasDeProductos } from './dependencias-de-productos.js';

export class CrearProducto {
  constructor(private readonly dependencias: DependenciasDeProductos) {}

  /**
   * @throws ProductoInvalido u otro error de datos si no cumple las reglas del dominio o si algo que referencia no existe.
   * @throws RecursoDuplicado si repite el nombre o el código.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeProducto): Promise<ProductoDto> {
    const { unidadDeTrabajo, repositorio, consultas, referencias } = this.dependencias;
    const producto = Producto.crear(Identificador.desde(operador.empresaId), datosDeProducto(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await verificarReferencias(referencias, solicitud, null);
      await repositorio.agregar(producto);
      return consultas.obtener(producto.id.valor);
    });
  }
}
