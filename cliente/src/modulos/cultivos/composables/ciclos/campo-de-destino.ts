import type { Cultivo } from '../../servicios/cultivos.api';

/** Cómo sale el «Destino» del ciclo: el campo, solo el enlace «Elegir destino» o nada. */
export type ModoDelDestino = 'campo' | 'enlace' | 'oculto';

/**
 * El campo se ve si el cultivo tiene productos ligados a un destino; en los demás anuales, tras un enlace. Lo que el
 * ciclo ya tenga puesto se ve siempre (eso lo decide el componente). No se comparan nombres de cultivos.
 */
export function modoDelDestino(
  cultivo: Pick<Cultivo, 'id' | 'clase'> | undefined,
  cultivosConDestino: readonly string[],
): ModoDelDestino {
  if (!cultivo) return 'oculto';
  if (cultivosConDestino.includes(cultivo.id)) return 'campo';
  return cultivo.clase === 'anual' ? 'enlace' : 'oculto';
}
