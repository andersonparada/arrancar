import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeProducto } from '../../datos-de-producto.js';
import type { ProductoDto, SolicitudDeProducto } from '../../dto/producto.dto.js';
import {
  exigirModuloDelArticulo,
  productoExistente,
  verificarQueNoSeaComponente,
  verificarReferencias,
  type DependenciasDeProductos,
} from '../../apoyo/productos/dependencias-de-productos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface CambioDeProducto {
  productoId: string;
  solicitud: SolicitudDeProducto;
}

export class ActualizarProducto extends CasoDeUsoConFuncion<CambioDeProducto, ProductoDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeProductos) {
    super(dependencias.guardia);
  }

  /**
   * El cambio de precio queda en la auditoría (`corregir`, con el antes y el después); inactivar y reactivar, también.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws ProductoConVentas si ya tiene ventas y se cambia su tipo, su artículo o su descarga.
   */
  protected async correr(operador: Operador, { productoId, solicitud }: CambioDeProducto): Promise<ProductoDto> {
    const { repositorio, consultas, referencias } = this.dependencias;
    const producto = await productoExistente(repositorio, productoId);
    const anterior = await consultas.obtener(productoId);
    await exigirModuloDelArticulo(this.dependencias.modulos, operador, {
      articuloId: solicitud.articuloId,
      anterior: anterior.articuloId,
    });
    await verificarReferencias(referencias, solicitud, productoId);
    await verificarQueNoSeaComponente(referencias, solicitud, productoId);
    const conVentas = await repositorio.tieneVentas(producto.id);
    producto.cambiarDatos(datosDeProducto(solicitud), { conVentas });
    await repositorio.guardar(producto);
    const actual = await consultas.obtener(productoId);
    await this.auditar(anterior, actual);
    return actual;
  }

  private async auditar(anterior: ProductoDto, actual: ProductoDto): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'cuentas-por-cobrar.productos', registroId: anterior.id };
    if (anterior.precio !== actual.precio) {
      await auditoria.registrar({ ...entrada, accion: 'corregir', anterior: { antes: anterior, despues: actual } });
    }
    await auditarCambioDeEstado(auditoria, {
      ...entrada,
      anterior,
      activoAntes: anterior.activo,
      activoDespues: actual.activo,
    });
  }
}
