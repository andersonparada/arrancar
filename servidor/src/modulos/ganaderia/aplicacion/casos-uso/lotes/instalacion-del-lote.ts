import { instalacionExistente } from '../instalaciones/dependencias-de-instalaciones.js';
import type { RepositorioInstalaciones } from '../../puertos/repositorio-instalaciones.js';

/**
 * Revisa la instalación que se le quiere poner a un lote de esa finca; sin instalación no hay nada que revisar.
 * @throws RecursoNoEncontrado si no existe o no se ve; InstalacionDeOtraFinca o InstalacionInactiva.
 */
export async function exigirInstalacionDelLote(
  instalaciones: Pick<RepositorioInstalaciones, 'buscar'>,
  { instalacionId, localidadId }: { instalacionId?: string | null; localidadId: string },
): Promise<void> {
  if (!instalacionId) return;
  (await instalacionExistente(instalaciones, instalacionId)).exigirQueReciba(localidadId);
}
