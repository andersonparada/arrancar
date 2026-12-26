import type * as contrato from '../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que Planilla le pide a Cultivos; con él apagado no se le envía nada. */
export interface LaboresEnCultivos {
  activo(operador: Operador): Promise<boolean>;
  lugares(operador: Operador, de: { localidadId: string; fecha: string }): Promise<contrato.LugaresParaLabores>;
  registrar(operador: Operador, orden: contrato.OrdenDeLaboresDelDia): Promise<contrato.LaboresDelDiaRegistradas>;
  /** Los números de las labores de ese día y finca con jornales anotados en Cultivos. */
  jornalesAnotados(operador: Operador, de: { localidadId: string; fecha: string }): Promise<string[]>;
  /** Con Cultivos apagado no se llama. */
  enlaces(operador: Operador): Promise<contrato.EnlacesConLasLaboresDePlanilla>;
  tiposSinEnlace(operador: Operador): Promise<contrato.TipoDeLaborSinEnlace[]>;
  enlazar(operador: Operador, enlaces: contrato.EnlaceDeTipoDeLabor[]): Promise<{ enlazados: number }>;
}
