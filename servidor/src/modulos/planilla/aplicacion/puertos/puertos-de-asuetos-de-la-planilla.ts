import type { PlanillaParaLeer } from './puertos-de-calculo.js';

/** Lo que la planilla pregunta sobre los asuetos de la empresa que ella u otra debió pagar. */
export interface ConsultasDeAsuetosDeLaPlanilla {
  /** ¿Un asueto de la empresa del período se registró o cambió después de calcularla, o se calculó sin ellos? */
  cambiaronDespuesDelCalculo(planillaId: string): Promise<boolean>;
  /** A quiénes les falta un asueto de la empresa en la ordinaria aprobada de ese grupo y período. */
  porCompletar(planilla: PlanillaParaLeer): Promise<string[]>;
  /** El nombre de un concepto activo con que anotar un recargo como monto (salario extraordinario de monto fijo). */
  conceptoParaElRecargo(): Promise<string | null>;
  /** Las líneas de asueto pagado de la planilla cuya fecha es posterior a `hoy`, por fecha y persona. */
  pagadosPorVenir(planillaId: string, hoy: string): Promise<{ fecha: string; persona: string }[]>;
}
