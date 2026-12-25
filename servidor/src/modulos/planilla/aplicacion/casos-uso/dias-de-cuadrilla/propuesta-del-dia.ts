import type { DescansoDelDia } from '../../../dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import type { DiaPorAnotar } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { PersonaPropuesta } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { descansosDelDia } from './leer-descansos.js';

/**
 * Vienen marcados los contratados, salvo los prestados, los nuevos, los de un primer día sin dueño claro (§8.3) y a quien
 * la fecha le toca descanso o asueto entero: ese día solo viene quien fue llamado. En medio asueto la mañana se trabaja.
 */
export const vienePresente = ({ contratado, prestado, sinMarcar }: PersonaPropuesta, descanso: DescansoDelDia = 'no') =>
  contratado && !prestado && !sinMarcar && descanso !== 'si';

/**
 * ¿Los presentes son exactamente los que se proponían? Es la señal de un día guardado sin mirar (gente inventada); la
 * calcula el servidor con su propia propuesta, nunca la pantalla. Si no se proponía a nadie, no hay nada que confirmar.
 */
export async function vinieronComoSeProponia(
  dependencias: DependenciasDeDias,
  { cuadrillaId, localidadId, fecha, personas }: DiaPorAnotar,
  grupoDePagoId: string,
): Promise<boolean> {
  // Alguien nuevo nunca estaba en la propuesta.
  if (personas.some(({ trabajadorId }) => trabajadorId === undefined)) return false;
  const { propuesta, consultas } = dependencias;
  const todos = await propuesta.personas({ cuadrillaId, localidadId, grupoDePagoId, fecha });
  const condiciones = await consultas.condiciones(
    todos.map(({ trabajadorId }) => trabajadorId),
    fecha,
  );
  const descansos = await descansosDelDia(dependencias, condiciones, fecha);
  const propuestos = todos.filter((persona) => vienePresente(persona, descansos.get(persona.trabajadorId)));
  if (propuestos.length === 0) return false;
  const presentes = new Set(
    personas.filter((p) => p.situacion === 'presente').map(({ trabajadorId }) => trabajadorId!),
  );
  return propuestos.length === presentes.size && propuestos.every(({ trabajadorId }) => presentes.has(trabajadorId));
}
