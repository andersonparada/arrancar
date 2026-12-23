import type { Activo } from '../../servicios/activos.api';
import type { EdicionDeAsignacion } from './edicion-de-capitalizacion';

/** La parte va a un bien de control (nuevo, que ya existe o una compra conjunta): su costo es gasto. */
export function vaABienDeControl(parte: EdicionDeAsignacion, activos: readonly Activo[]): boolean {
  if (parte.destino === 'nuevo') return parte.nuevo.tipoDeRegistro === 'bien_de_control';
  const reciben = activos.filter((activo) =>
    parte.destino === 'existente'
      ? activo.id === parte.activoId
      : parte.altaConjuntaId !== null && activo.altaConjuntaId === parte.altaConjuntaId,
  );
  return reciben.some((activo) => activo.tipoDeRegistro === 'bien_de_control');
}

/** Las líneas que necesitan saber a qué gasto va algo, sin repetir. */
export const lineasConBienDeControl = (
  partes: readonly EdicionDeAsignacion[],
  activos: readonly Activo[],
): string[] => [...new Set(partes.filter((parte) => vaABienDeControl(parte, activos)).map(({ lineaId }) => lineaId))];
