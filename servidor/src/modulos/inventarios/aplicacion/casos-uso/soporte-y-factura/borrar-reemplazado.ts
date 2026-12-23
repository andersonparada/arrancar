import { RECURSO_DE_AJUSTES } from '../ajustes/dependencias-de-ajustes.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

/** El archivo que tenía la línea y el que le queda. */
export interface Reemplazo {
  anterior: string | null;
  queda?: string | null;
}

/**
 * Borra el archivo que una línea **por aprobar** acaba de dejar (todavía no respaldaba nada de ella), salvo que otra
 * línea lo use (las de una merma comparten el acta) o que haya respaldado una aprobada. Se llama ya cambiada la línea.
 */
export async function borrarSiNadieLoUsa(
  dependencias: DependenciasDeSoporteYFactura,
  { anterior, queda }: Reemplazo,
): Promise<void> {
  if (!anterior || anterior === queda || (await dependencias.archivos.sigueRespaldando(anterior))) return;
  await dependencias.soportes.eliminar(anterior, RECURSO_DE_AJUSTES);
}
