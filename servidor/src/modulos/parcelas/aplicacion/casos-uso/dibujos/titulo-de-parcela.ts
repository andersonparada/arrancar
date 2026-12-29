import { centesimasATexto, textoACentesimas } from '../../../dominio/superficie.js';
import type { LigasDeInmuebles } from '../../puertos/repositorio-parcelas.js';

/**
 * La superficie del título que abarca la parcela: la suma de las porciones escritas; o, si liga un solo inmueble sin
 * porción y nadie más tiene porciones de él, su superficie registral. Si no se sabe, nulo.
 */
export async function tituloDeParcela(ligas: LigasDeInmuebles, parcelaId: string): Promise<string | null> {
  const propias = await ligas.listar(parcelaId);
  if (propias.length === 0) return null;
  if (propias.every(({ superficieM2 }) => superficieM2 !== null)) {
    const suma = propias.reduce((total, { superficieM2 }) => total + textoACentesimas(superficieM2 as string), 0);
    return centesimasATexto(suma);
  }
  if (propias.length > 1) return null;
  const [inmueble] = await ligas.porcionesPorInmueble(parcelaId);
  return inmueble && Number(inmueble.sumaDePorcionesM2) === 0 ? inmueble.superficieRegistralM2 : null;
}
