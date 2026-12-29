import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { exigirDescargaDeLaReceta } from '../../apoyo/productos/al-momento.js';
import { exigirPoderSacarDeBodega, permisosParaLaCasilla } from '../../apoyo/productos/fuera-de-bodega.js';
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

export class CrearProducto extends CasoDeUsoConFuncion<
  SolicitudDeProducto,
  ProductoDto,
  AsignacionesDelUsuario | undefined
> {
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
   * @throws AccesoDenegado si marca «No pasa por bodega» sin el permiso.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeProducto,
    asignaciones: AsignacionesDelUsuario | undefined,
  ): Promise<ProductoDto> {
    const { repositorio, consultas, referencias, modulos } = this.dependencias;
    await exigirModuloDelArticulo(modulos, operador, { articuloId: solicitud.articuloId, anterior: null });
    const producto = Producto.crear(Identificador.desde(operador.empresaId), datosDeProducto(solicitud));
    await verificarReferencias(referencias, solicitud, null);
    await exigirDescargaDeLaReceta(this.dependencias.recetasAlMomento, { operador, solicitud, anterior: null });
    await exigirPoderSacarDeBodega(this.dependencias, { operador, solicitud, anterior: null, asignaciones });
    await repositorio.agregar(producto);
    const creado = await consultas.obtener(producto.id.valor);
    if (creado.fueraDeBodega) await this.dejarRastro(creado);
    return creado;
  }

  protected override antesDeAbrir(operador: Operador, solicitud: SolicitudDeProducto) {
    return permisosParaLaCasilla(this.dependencias, operador, solicitud);
  }

  private dejarRastro(creado: ProductoDto): Promise<void> {
    const entrada = { recurso: 'cuentas-por-cobrar.productos', registroId: creado.id };
    return this.dependencias.auditoria.registrar({ ...entrada, accion: 'corregir', anterior: creado });
  }
}
