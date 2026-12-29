import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../core/contratos/mediador.contratos.js';

export type RenglonMedido = OrdenesEntreModulos['inventarios.medir_renglones']['respuesta']['renglones'][number];

export interface RenglonPorMedir {
  articuloId: string;
  cantidad: string;
  unidadId?: string | null;
}

export interface InventarioParaRecetas {
  /** @throws RecursoNoEncontrado, ElementoInactivo (salvo `aceptarInactivos`), UnidadSinConversion. */
  medir(operador: Operador, renglones: RenglonPorMedir[], aceptarInactivos?: boolean): Promise<RenglonMedido[]>;
  marcarSiLlevaExistencia(operador: Operador, articuloId: string, llevaExistencia: boolean): Promise<void>;
}
