import type { Conteo } from '../../../dominio/conteo.js';
import type { LineaDeConteo } from '../../../dominio/diferencias-de-conteo.js';
import { ConteoInvalido } from '../../../dominio/errores-de-conteos.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

/**
 * Las líneas de un lote son de un lote por cabezas que está (o estaba ese día) en la finca del conteo, con su especie y su
 * propiedad.
 * @throws RecursoNoEncontrado, LoteDeOtroManejo o ConteoInvalido.
 */
export async function exigirLineasDeLote(
  { lotes, hato }: Pick<DependenciasDeConteos, 'lotes' | 'hato'>,
  conteo: Conteo,
  lineas: readonly LineaDeConteo[],
): Promise<void> {
  const deLote = lineas.filter((linea) => linea.loteId !== null);
  if (deLote.length === 0) return;
  const { localidadId, fecha } = conteo.instantanea();
  const estaban = new Set((await hato.deLaFinca(localidadId, fecha)).map((fila) => fila.loteId));
  for (const linea of deLote) {
    const lote = await loteExistente(lotes, linea.loteId!);
    lote.exigirPorCabezas();
    const datos = lote.instantanea();
    if (datos.localidadId !== localidadId && !estaban.has(linea.loteId))
      throw new ConteoInvalido('El lote es de otra finca que el conteo.');
    if (linea.especie !== datos.especie || linea.propiedad !== datos.propiedad)
      throw new ConteoInvalido('La especie y la propiedad de la línea son las del lote.');
  }
}
