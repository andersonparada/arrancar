import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ProductoSanitario } from '../../../dominio/producto-sanitario.js';
import type { ArticulosDeInventarios } from '../../puertos/articulos-de-inventarios.js';
import type { ConsultasProductosSanitarios } from '../../puertos/consultas-productos-sanitarios.js';
import type { RepositorioProductosSanitarios } from '../../puertos/repositorio-productos-sanitarios.js';

/** Lo que usan los casos de uso de los productos sanitarios. */
export interface DependenciasDeProductosSanitarios {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioProductosSanitarios;
  consultas: ConsultasProductosSanitarios;
  auditoria: Auditoria;
  articulos: ArticulosDeInventarios;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function productoSanitarioExistente(
  repositorio: RepositorioProductosSanitarios,
  id: string,
): Promise<ProductoSanitario> {
  const productoSanitario = await repositorio.buscar(Identificador.desde(id));
  if (!productoSanitario) throw new RecursoNoEncontrado('El producto sanitario');
  return productoSanitario;
}
