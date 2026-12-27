import type { TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';

/** El nombre del dueño sale de Terceros cuando se eligió uno registrado; si no, el que se escribió. */
export async function conPropietario<T extends { propietarioId?: string | null; propietario?: string | null }>(
  terceros: TercerosDeLaCuenta,
  solicitud: T,
): Promise<T> {
  if (!solicitud.propietarioId) return solicitud;
  return { ...solicitud, propietario: await terceros.nombreDe(solicitud.propietarioId) };
}
