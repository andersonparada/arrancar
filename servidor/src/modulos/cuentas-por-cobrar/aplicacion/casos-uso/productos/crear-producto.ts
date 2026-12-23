import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Producto } from '../../../dominio/producto.js';
import { datosDeProducto } from '../../datos-de-producto.js';
import type { ProductoDto, SolicitudDeProducto } from '../../dto/producto.dto.js';
import {
  exigirModuloDelArticulo,
  verificarReferencias,
  type DependenciasDeProductos,
} from '../../apoyo/productos/dependencias-de-productos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class CrearProducto extends CasoDeUsoConFuncion<SolicitudDeProducto, ProductoDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeProductos) {
    super(dependencias.guardia);
  }

  /**
   * @throws ProductoInvalido u otro error de datos si no cumple las reglas del dominio o si algo que referencia no existe.
   * @throws RecursoDuplicado si repite el nombre o el código.
   * @throws RequiereInventarios si descarga de un artículo y la cuenta no tiene ese módulo.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeProducto): Promise<ProductoDto> {
    const { repositorio, consultas, referencias, modulos } = this.dependencias;
    await exigirModuloDelArticulo(modulos, operador, { articuloId: solicitud.articuloId, anterior: null });
    const producto = Producto.crear(Identificador.desde(operador.empresaId), datosDeProducto(solicitud));
    await verificarReferencias(referencias, solicitud, null);
    await repositorio.agregar(producto);
    return consultas.obtener(producto.id.valor);
  }
}
