import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { exigirDescargaDeLaReceta } from '../../apoyo/productos/al-momento.js';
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
   * El cambio de precio, de casillas o del nombre de uno fuera de bodega queda en la auditoría (`corregir`, con el antes y el después); inactivar y reactivar, también.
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
    const revision = { operador, solicitud, anterior };
    const hechoAlMomento = await exigirDescargaDeLaReceta(this.dependencias.recetasAlMomento, revision);
    const conVentas = await repositorio.tieneVentas(producto.id);
    producto.cambiarDatos(datosDeProducto(solicitud), { conVentas, hechoAlMomento });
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
    const marca = { operador, solicitud, anterior, asignaciones };
    await exigirPoderSacarDeBodega(this.dependencias, marca);
  }

  private async auditar(anterior: ProductoDto, actual: ProductoDto): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'cuentas-por-cobrar.productos', registroId: anterior.id };
    const vigilados = ['precio', 'precioAlVender', 'fueraDeBodega'] as const;
    // Marcado «No pasa por bodega», el nombre decide qué se deja de descontar.
    const cambia =
      vigilados.some((campo) => anterior[campo] !== actual[campo]) ||
      (actual.fueraDeBodega && anterior.nombre !== actual.nombre);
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
