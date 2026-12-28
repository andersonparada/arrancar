import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { ProductoInvalido } from '../../../dominio/producto.js';
import type { SolicitudDeProducto } from '../../dto/producto.dto.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { DependenciasDeProductos } from './dependencias-de-productos.js';

const PERMISO = 'cuentas-por-cobrar.productos.vender-sin-control';

interface Marca {
  operador: Operador;
  solicitud: SolicitudDeProducto;
  /** Si el producto ya estaba marcado; al registrarlo, no. */
  yaEstaba: boolean;
  asignaciones: AsignacionesDelUsuario | undefined;
}

/** Los permisos se leen antes de abrir la transacción y solo si se pide la casilla. */
export async function permisosParaLaCasilla(
  { permisosDeUsuario }: DependenciasDeProductos,
  operador: Operador,
  solicitud: SolicitudDeProducto,
): Promise<AsignacionesDelUsuario | undefined> {
  if (!solicitud.fueraDeBodega) return undefined;
  return permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
}

/**
 * Marcar «No pasa por bodega» exige `productos.vender-sin-control`, tener Inventarios y que no haya un artículo de
 * bodega activo con el mismo nombre, para que no se venda sin descontar lo que sí se cuenta.
 * @throws AccesoDenegado, RequiereInventarios o ProductoInvalido
 */
export async function exigirPoderSacarDeBodega(
  { modulos, referencias }: DependenciasDeProductos,
  { operador, solicitud, yaEstaba, asignaciones }: Marca,
): Promise<void> {
  if (!solicitud.fueraDeBodega || yaEstaba) return;
  if (!asignaciones || !tienePermiso(asignaciones, PERMISO)) {
    throw new AccesoDenegado('Marcar «No pasa por bodega» exige un permiso especial.');
  }
  await modulos.exigirActivos(operador);
  const articulo = await referencias.articuloActivoConNombre(solicitud.nombre);
  if (articulo) {
    throw new ProductoInvalido(
      `Ya hay un artículo de bodega «${articulo}». Venda ese, para que se descuente la existencia.`,
    );
  }
}
