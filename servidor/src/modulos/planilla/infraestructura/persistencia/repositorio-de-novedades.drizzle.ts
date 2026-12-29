import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeNovedades } from '../../aplicacion/puertos/puertos-de-novedades.js';
import type { Novedad, NovedadId } from '../../dominio/novedad.js';
import { bloquearPersonas } from './bloquear-personas.js';
import { mapeadorDeNovedad } from './novedad.mapeador.js';
import { novedades } from './novedades.tablas.js';

/** Las tablas tienen seguridad por empresa, localidad y grupo (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeNovedadesDrizzle implements RepositorioDeNovedades {
  async buscar(id: NovedadId): Promise<Novedad | null> {
    const [fila] = await transaccionEnCurso().select().from(novedades).where(eq(novedades.id, id.valor));
    return fila ? mapeadorDeNovedad.aEntidad(fila) : null;
  }

  async agregarVarias(lista: Novedad[]): Promise<void> {
    if (lista.length === 0) return;
    await transaccionEnCurso()
      .insert(novedades)
      .values(lista.map((novedad) => mapeadorDeNovedad.aFila(novedad)));
  }

  bloquearPersonas(trabajadorIds: string[]): Promise<void> {
    return bloquearPersonas(trabajadorIds);
  }

  /**
   * Solo cambian el estado, el descanso movido y lo que se dice después de un destajo (PL-MED): el precio y lo producido
   * de unas horas con recargo y la parte del día de unas unidades. Lo demás de una novedad no se reescribe.
   */
  async guardar(novedad: Novedad): Promise<void> {
    const { estado, descansoMovidoA, precio, producido, unidadProducida, parteDelDia, esRecargoDeLaTarde } =
      novedad.instantanea();
    await transaccionEnCurso()
      .update(novedades)
      .set({
        estado,
        descansoMovidoA: descansoMovidoA ?? null,
        precio,
        producido: producido ?? null,
        unidadProducida: unidadProducida ?? null,
        parteDelDia,
        esRecargoDeLaTarde: esRecargoDeLaTarde ?? null,
      })
      .where(eq(novedades.id, novedad.id.valor));
  }
}
