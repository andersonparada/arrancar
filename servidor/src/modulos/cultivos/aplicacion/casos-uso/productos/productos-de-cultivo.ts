import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  CatalogoParaProductos,
  ConsultasDeProductosDeCultivo,
  RepositorioProductosDeCultivo,
} from '../../puertos/productos-de-cultivo.js';

/** Lo que usan los casos de uso de los productos de un cultivo. */
export interface DependenciasDeProductos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioProductosDeCultivo;
  consultas: ConsultasDeProductosDeCultivo;
  catalogo: CatalogoParaProductos;
  auditoria: Auditoria;
}
