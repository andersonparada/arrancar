import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { CalculadorDeMerma } from '../mermas/calculador-de-merma.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type { ConsultasDeConteos, LectorDePoliticaDeConteos } from '../../puertos/entorno-de-conteos.js';
import type { ConteoGuardado, RepositorioDeConteos } from '../../puertos/repositorio-de-conteos.js';
import type { RepositorioDeAjustes } from '../../puertos/repositorio-de-ajustes.js';

/** El recurso de la auditoría de los conteos. */
export const RECURSO_DE_CONTEOS = 'inventarios.conteos';

/** La clave del correlativo del número del conteo. */
export const CORRELATIVO_DE_CONTEOS = 'inventarios.conteos';

/** Lo que usan los casos de uso del inventario físico: el kardex (para su existencia) y lo propio de los conteos. */
export interface DependenciasDeConteos extends DependenciasDelKardex {
  conteos: RepositorioDeConteos;
  consultasDeConteos: ConsultasDeConteos;
  /** El ajuste por aprobar que nace al cerrar un conteo con diferencias. */
  ajustes: RepositorioDeAjustes;
  politicaDeConteos: LectorDePoliticaDeConteos;
  mermas: CalculadorDeMerma;
}

/**
 * Busca un conteo y toma su fila hasta el fin de la transacción: `compartido` para contar (varias personas a la vez) y
 * `exclusivo` para cerrar o anular (no se cruzan con nadie que cuente).
 * @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega.
 */
export async function buscarConteo(
  dependencias: DependenciasDeConteos,
  conteoId: string,
  bloqueo: 'compartido' | 'exclusivo',
): Promise<ConteoGuardado> {
  const conteo = await dependencias.conteos.buscar(conteoId, bloqueo);
  if (!conteo) throw new RecursoNoEncontrado('El conteo');
  return conteo;
}
