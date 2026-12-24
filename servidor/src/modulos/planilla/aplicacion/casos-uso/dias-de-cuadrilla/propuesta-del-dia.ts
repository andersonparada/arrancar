import type { DiaPorAnotar } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { PersonaPropuesta } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

/** Vienen marcados los contratados, salvo los prestados, los nuevos y los de un primer día sin dueño claro (§8.3). */
export const vienePresente = ({ contratado, prestado, sinMarcar }: PersonaPropuesta) =>
  contratado && !prestado && !sinMarcar;

/**
 * ¿Los presentes son exactamente los que se proponían? Es la señal de un día guardado sin mirar (gente inventada); la
 * calcula el servidor con su propia propuesta, nunca la pantalla.
 */
export async function vinieronComoSeProponia(
  { propuesta }: DependenciasDeDias,
  { cuadrillaId, localidadId, fecha, personas }: DiaPorAnotar,
  grupoDePagoId: string,
): Promise<boolean> {
  // Alguien nuevo nunca estaba en la propuesta.
  if (personas.some(({ trabajadorId }) => trabajadorId === undefined)) return false;
  const propuestos = (await propuesta.personas({ cuadrillaId, localidadId, grupoDePagoId, fecha })).filter(
    vienePresente,
  );
  const presentes = new Set(
    personas.filter((p) => p.situacion === 'presente').map(({ trabajadorId }) => trabajadorId!),
  );
  return propuestos.length === presentes.size && propuestos.every(({ trabajadorId }) => presentes.has(trabajadorId));
}
