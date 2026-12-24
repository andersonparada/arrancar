import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { JornalesDePlanillaEnConfiguracion } from '../infraestructura/jornales-de-planilla-en-configuracion.js';

/**
 * Desde qué fecha los jornales de las siembras se anotan en «El día de la cuadrilla», para que «Registrar labor» no los
 * pida. Sin Planilla, o mientras se anoten en Cultivos, no dice nada.
 */
export async function valoresDeSesionDeJornales(contexto: ContextoEmpresa): Promise<Record<string, unknown>> {
  const desde = await new JornalesDePlanillaEnConfiguracion().rigeDesde(contexto);
  return desde ? { 'cultivos.jornales.de_planilla_desde': desde } : {};
}
