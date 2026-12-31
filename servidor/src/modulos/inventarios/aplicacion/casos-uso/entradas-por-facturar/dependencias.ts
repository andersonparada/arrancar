import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { AlmacenDeLotes } from '../../puertos/almacen-de-lotes.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type {
  ConsultasDeEntradasPorFacturar,
  DatosParaEstimarCompras,
  PreciosAnteriores,
  ProveedoresDeInventarios,
  RepositorioDeEntradasPorFacturar,
} from '../../puertos/entradas-por-facturar.js';

export const RECURSO_DE_ENTRADAS_POR_FACTURAR = 'inventarios.entradas-por-facturar';

/** Lo que usan los casos de uso de «Me llegó», además del kardex. */
export interface DependenciasDeEntradasPorFacturar extends DependenciasDelKardex {
  entradas: RepositorioDeEntradasPorFacturar;
  consultasPorFacturar: ConsultasDeEntradasPorFacturar;
  proveedores: ProveedoresDeInventarios;
  precios: PreciosAnteriores;
  estimacion: DatosParaEstimarCompras;
  documentosProtegidos: DocumentosProtegidos;
  lotes: AlmacenDeLotes;
}
