import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Costo, CostoId } from '../../../dominio/costo.js';
import type { LineasDelLibro } from '../../puertos/lineas-del-libro.js';
import type { RepositorioCostos } from '../../puertos/repositorio-costos.js';
import type { DatosDeLaAnulacion } from './eventos-de-costos.js';

export interface LectoresDeAnulacion {
  costos: Pick<RepositorioCostos, 'buscar'>;
  lineas: LineasDelLibro;
}

/** La compra y el costo raíz de un costo que se acaba de anular (ya guardado), para su evento. */
export async function datosDeAnulacion(
  { costos, lineas }: LectoresDeAnulacion,
  costo: Costo,
  hoy: string,
): Promise<DatosDeLaAnulacion> {
  const { lineaDeDocumentoId, costoRaizId } = costo.instantanea();
  const [linea] = lineaDeDocumentoId ? await lineas.buscar([lineaDeDocumentoId]) : [];
  const raiz = costoRaizId ? await costos.buscar(Identificador.desde(costoRaizId) as CostoId) : null;
  return { hoy, ...(linea ? { linea } : {}), ...(raiz ? { raiz } : {}) };
}
