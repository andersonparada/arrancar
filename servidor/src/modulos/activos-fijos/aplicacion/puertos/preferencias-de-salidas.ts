import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { CausaDeDescarte } from '../../dominio/descarte.js';

export type ProcedenciaPropuesta = 'segun_clase' | 'ninguna';

/** Cómo quiere la empresa que se propongan y avisen las salidas de la puente (CT-ORI-g). */
export interface PreferenciasDeSalidas {
  causaPropuesta(contexto: ContextoEmpresa): Promise<CausaDeDescarte | null>;
  procedenciaPropuesta(contexto: ContextoEmpresa): Promise<ProcedenciaPropuesta>;
  avisaNotaSinMarca(contexto: ContextoEmpresa): Promise<boolean>;
  avisaNotaDeFacturaCapitalizada(contexto: ContextoEmpresa): Promise<boolean>;
}
