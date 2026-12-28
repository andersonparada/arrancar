import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { exigirPoderSacarDeBodega, permisosParaLaCasilla } from '../../apoyo/productos/fuera-de-bodega.js';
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

interface Verificacion {
  solicitud: SolicitudDeProducto;
  anterior: ProductoDto;
  asignaciones: AsignacionesDelUsuario | undefined;
}

export class ActualizarProducto extends CasoDeUsoConFuncion<
  CambioDeProducto,
  ProductoDto,
  AsignacionesDelUsuario | undefined
> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeProductos) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador, { solicitud }: CambioDeProducto) {
    return permisosParaLaCasilla(this.dependencias, operador, solicitud);
  }

  /**
   * El cambio de precio o de casillas queda en la auditoría (`corregir`, con el antes y el después); inactivar y reactivar, también.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws ProductoConVentas si ya tiene ventas y se cambia su tipo, su artículo o su descarga.
   */
  protected async correr(
    operador: Operador,
    { productoId, solicitud }: CambioDeProducto,
    asignaciones: AsignacionesDelUsuario | undefined,
  ): Promise<ProductoDto> {
    const { repositorio, consultas } = this.dependencias;
    const producto = await productoExistente(repositorio, productoId);
    const anterior = await consultas.obtener(productoId);
    await this.verificar(operador, { solicitud, anterior, asignaciones });
    const conVentas = await repositorio.tieneVentas(producto.id);
    producto.cambiarDatos(datosDeProducto(solicitud), { conVentas });
    await repositorio.guardar(producto);
    const actual = await consultas.obtener(productoId);
    await this.auditar(anterior, actual);
    return actual;
  }

  private async verificar(operador: Operador, { solicitud, anterior, asignaciones }: Verificacion): Promise<void> {
    const { referencias, modulos } = this.dependencias;
    const articulo = { articuloId: solicitud.articuloId, anterior: anterior.articuloId };
    await exigirModuloDelArticulo(modulos, operador, articulo);
    await verificarReferencias(referencias, solicitud, anterior.id);
    await verificarQueNoSeaComponente(referencias, solicitud, anterior.id);
    const marca = { operador, solicitud, yaEstaba: anterior.fueraDeBodega, asignaciones };
    await exigirPoderSacarDeBodega(this.dependencias, marca);
  }

  private async auditar(anterior: ProductoDto, actual: ProductoDto): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'cuentas-por-cobrar.productos', registroId: anterior.id };
    const cambia = (['precio', 'precioAlVender', 'fueraDeBodega'] as const).some(
      (campo) => anterior[campo] !== actual[campo],
    );
    if (cambia) {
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
