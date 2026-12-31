import type { ContextoEmpresa } from '../../../../core/compartido/aplicacion/contexto-empresa.js';
import { sinSegregacion } from '../../../dominio/ajuste.js';
import type { LectorDePoliticaDeAjustes } from '../../puertos/entorno-de-ajustes.js';

export interface SobreLoPropio {
  /** Si puede actuar sobre el ajuste aunque lo haya registrado. */
  permitido: boolean;
  /** Si lo registró y puede solo porque es el dueño: se marca y queda en la auditoría. */
  porElDueno: boolean;
}

/**
 * Qué puede quien pregunta sobre un ajuste según quién lo registró. Al dueño solo se le busca cuando hace falta: la
 * empresa no lo permite ya y el ajuste es suyo. Se llama dentro de la unidad de trabajo.
 */
export async function sobreLoPropio(
  politica: LectorDePoliticaDeAjustes,
  quien: ContextoEmpresa,
  creadoPor: string | null,
): Promise<SobreLoPropio> {
  const libre = sinSegregacion(await politica.paraEmpresa(quien));
  const porElDueno = !libre && creadoPor === quien.usuarioId && (await politica.elDuenoPuedeSolo(quien));
  return { permitido: libre || porElDueno, porElDueno };
}
