import type { Auditoria } from '../../../../compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../compartido/aplicacion/unidad-de-trabajo.js';
import type { EmpresasDeLaCuenta, RepositorioDeDuenos } from '../../puertos/duenos-de-empresas.js';

export const RECURSO_DE_DUENOS = 'core.duenos-de-empresas';

export interface DependenciasDeDuenos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDuenos;
  empresas: EmpresasDeLaCuenta;
  auditoria: Auditoria;
}
