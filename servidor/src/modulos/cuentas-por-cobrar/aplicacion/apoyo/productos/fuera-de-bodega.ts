import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { RequiereInventarios } from '../../../dominio/errores-de-descarga.js';
import { ProductoInvalido } from '../../../dominio/producto.js';
import type { ProductoDto, SolicitudDeProducto } from '../../dto/producto.dto.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { DependenciasDeProductos } from './dependencias-de-productos.js';

const PERMISO = 'cuentas-por-cobrar.productos.vender-sin-control';

interface Marca {
  operador: Operador;
  solicitud: SolicitudDeProducto;
  /** El producto como estaba; al registrarlo, `null`. */
  anterior: Pick<ProductoDto, 'fueraDeBodega' | 'nombre'> | null;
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
 * Marcar «No pasa por bodega», o cambiar el nombre de un producto ya marcado, exige `productos.vender-sin-control` y que
 * no haya un artículo de bodega activo con ese nombre, para que no se venda sin descontar lo que sí se cuenta. Marcarlo
 * exige además Inventarios.
 * @throws AccesoDenegado, RequiereInventarios o ProductoInvalido
 */
export async function exigirPoderSacarDeBodega(dependencias: DependenciasDeProductos, marca: Marca): Promise<void> {
  if (!hayQueRevisar(marca)) return;
  const yaEstaba = marca.anterior?.fueraDeBodega ?? false;
  exigirPermiso(marca.asignaciones, yaEstaba);
  if (await hayInventarios(dependencias, marca.operador, yaEstaba)) {
    await exigirNombreSinArticulo(dependencias, marca.solicitud.nombre);
  }
}

/** Se revisa al marcarlo y cada vez que un marcado cambia de nombre. */
function hayQueRevisar({ solicitud, anterior }: Marca): boolean {
  if (!solicitud.fueraDeBodega) return false;
  return !anterior?.fueraDeBodega || anterior.nombre !== solicitud.nombre.trim();
}

function exigirPermiso(asignaciones: Marca['asignaciones'], yaEstaba: boolean): void {
  if (asignaciones && tienePermiso(asignaciones, PERMISO)) return;
  const accion = yaEstaba ? 'Cambiar el nombre de un producto marcado' : 'Marcar';
  throw new AccesoDenegado(`${accion} «No pasa por bodega» exige un permiso especial.`);
}

/** Sin Inventarios no se marca; un producto ya marcado se renombra sin nombrar ese módulo. */
async function hayInventarios(
  { modulos }: DependenciasDeProductos,
  operador: Operador,
  yaEstaba: boolean,
): Promise<boolean> {
  try {
    await modulos.exigirActivos(operador);
    return true;
  } catch (error) {
    if (yaEstaba && error instanceof RequiereInventarios) return false;
    throw error;
  }
}

async function exigirNombreSinArticulo({ referencias }: DependenciasDeProductos, nombre: string): Promise<void> {
  const articulo = await referencias.articuloActivoConNombre(nombre);
  if (articulo) {
    throw new ProductoInvalido(
      `Ya hay un artículo de bodega «${articulo}». Venda ese, para que se descuente la existencia.`,
    );
  }
}
