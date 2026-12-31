import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ProductoInvalido, type Producto } from '../../../dominio/producto.js';
import type { ProductoDto, SolicitudDeProducto } from '../../dto/producto.dto.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasProductos } from '../../puertos/consultas-productos.js';
import type { ModulosDeLaVenta } from '../../puertos/puertos-de-descarga.js';
import type { ReferenciasDeProducto } from '../../puertos/referencias-de-producto.js';
import type { RepositorioProductos } from '../../puertos/repositorio-productos.js';
import type { RecetasAlMomento } from '../../puertos/puertos-de-produccion.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que usan los casos de uso de los productos. */
export interface DependenciasDeProductos {
  guardia: GuardiaDeFunciones;
  repositorio: RepositorioProductos;
  consultas: ConsultasProductos;
  referencias: ReferenciasDeProducto;
  auditoria: Auditoria;
  modulos: ModulosDeLaVenta;
  permisosDeUsuario: PermisosDeUsuario;
  recetasAlMomento: RecetasAlMomento;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function productoExistente(repositorio: RepositorioProductos, id: string): Promise<Producto> {
  const producto = await repositorio.buscar(Identificador.desde(id));
  if (!producto) throw new RecursoNoEncontrado('El producto');
  return producto;
}

/**
 * Un producto que sale de la bodega solo se registra, o se ata a otro artículo, con Inventarios: la pantalla no ofrece
 * ese tipo sin él. Lo ya guardado se puede seguir editando.
 * @throws RequiereInventarios
 */
export async function exigirModuloDelArticulo(
  modulos: ModulosDeLaVenta,
  operador: Operador,
  cambio: { articuloId: string | null; anterior: string | null },
): Promise<void> {
  if (cambio.articuloId && cambio.articuloId !== cambio.anterior) await modulos.exigirActivos(operador);
}

/** Lo ya guardado, si se está editando. */
type ProductoAnterior = Pick<ProductoDto, 'id' | 'tipo' | 'articuloId'> | null;

/**
 * Publicar una receta convierte en platillo un artículo de cualquier tipo de inventario: el platillo que conserva su
 * artículo se sigue pudiendo editar.
 */
async function verificarArticulo(
  referencias: ReferenciasDeProducto,
  solicitud: SolicitudDeProducto,
  anterior: ProductoAnterior,
): Promise<void> {
  if (!solicitud.articuloId) return;
  const articulo = await referencias.articulo(solicitud.articuloId);
  if (!articulo) throw new ProductoInvalido('El artículo elegido no existe en Inventarios.');
  const yaEraSuPlatillo = anterior?.tipo === 'platillo' && anterior.articuloId === solicitud.articuloId;
  if (solicitud.tipo === 'platillo' && !yaEraSuPlatillo && articulo.tipoDeInventario !== 'producto_terminado') {
    throw new ProductoInvalido('Un platillo apunta a un artículo de tipo «producto terminado».');
  }
}

async function verificarConcepto(referencias: ReferenciasDeProducto, solicitud: SolicitudDeProducto): Promise<void> {
  const { conceptoDeIngresoId } = solicitud;
  if (conceptoDeIngresoId && !(await referencias.conceptoDeIngresoExiste(conceptoDeIngresoId))) {
    throw new ProductoInvalido('El concepto de ingreso elegido no existe.');
  }
}

async function verificarComponentes(
  referencias: ReferenciasDeProducto,
  solicitud: SolicitudDeProducto,
  propioId: string | null,
): Promise<void> {
  const ids = solicitud.componentes.map((componente) => componente.productoId);
  if (propioId && ids.includes(propioId)) throw new ProductoInvalido('Un combo no puede ser componente de sí mismo.');
  const encontrados = await referencias.productos(ids);
  if (encontrados.length !== new Set(ids).size) throw new ProductoInvalido('Un componente del combo no existe.');
  if (encontrados.some((producto) => producto.tipo === 'combo')) {
    throw new ProductoInvalido('Un componente no puede ser otro combo.');
  }
  if (encontrados.some((producto) => producto.precioAlVender)) {
    throw new ProductoInvalido('Un producto cuyo precio se pacta en cada venta no puede ir en un combo.');
  }
}

/**
 * Un combo es de un solo nivel, y lo que va en un combo tiene precio: quien ya es componente no puede volverse combo ni
 * pactar su precio en cada venta.
 * @throws ProductoInvalido
 */
export async function verificarQueNoSeaComponente(
  referencias: ReferenciasDeProducto,
  solicitud: SolicitudDeProducto,
  propioId: string,
): Promise<void> {
  if (solicitud.tipo !== 'combo' && !solicitud.precioAlVender) return;
  if (!(await referencias.esComponenteDeCombo(propioId))) return;
  throw new ProductoInvalido(
    solicitud.tipo === 'combo'
      ? 'El producto ya es componente de un combo: no puede ser combo a la vez.'
      : 'El producto es componente de un combo: su precio no puede pactarse en cada venta.',
  );
}

/**
 * Lo que el producto referencia debe existir en la empresa: el artículo, el concepto de ingreso y cada componente.
 * @throws ProductoInvalido si algo no existe o no corresponde al tipo.
 */
export async function verificarReferencias(
  referencias: ReferenciasDeProducto,
  solicitud: SolicitudDeProducto,
  anterior: ProductoAnterior,
): Promise<void> {
  await verificarArticulo(referencias, solicitud, anterior);
  await verificarConcepto(referencias, solicitud);
  await verificarComponentes(referencias, solicitud, anterior?.id ?? null);
}
