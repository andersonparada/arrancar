import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ResultadoDeEliminarSinHistoria } from '../../aplicacion/puertos/repositorio-ciclos.js';
import type { RepositorioPlantaciones } from '../../aplicacion/puertos/repositorio-plantaciones.js';
import type { Plantacion, PlantacionId } from '../../dominio/plantacion.js';
import { mapeadorDePlantacion } from './plantacion.mapeador.js';
import { parcelasDePlantaciones, plantaciones } from './plantaciones.tablas.js';

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioPlantacionesDrizzle implements RepositorioPlantaciones {
  async buscarBloqueando(id: PlantacionId): Promise<Plantacion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(plantaciones)
      .where(eq(plantaciones.id, id.valor))
      .for('update');
    return fila ? this.conParcelas(fila) : null;
  }

  async buscarPorCodigo(codigo: string): Promise<Plantacion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(plantaciones)
      .where(eq(plantaciones.codigo, codigo))
      .for('update');
    return fila ? this.conParcelas(fila) : null;
  }

  async agregar(plantacion: Plantacion): Promise<void> {
    await transaccionEnCurso().insert(plantaciones).values(mapeadorDePlantacion.aFila(plantacion));
    await this.agregarParcelas(plantacion);
  }

  async guardar(plantacion: Plantacion): Promise<void> {
    const {
      id,
      empresaId: _e,
      codigo: _c,
      localidadId: _l,
      cultivoId: _u,
      ...cambios
    } = mapeadorDePlantacion.aFila(plantacion);
    await transaccionEnCurso().update(plantaciones).set(cambios).where(eq(plantaciones.id, plantacion.id.valor));
    await transaccionEnCurso()
      .delete(parcelasDePlantaciones)
      .where(eq(parcelasDePlantaciones.plantacionId, plantacion.id.valor));
    await this.agregarParcelas(plantacion);
  }

  async eliminarSinHistoria(id: PlantacionId): Promise<ResultadoDeEliminarSinHistoria> {
    const resultado = await transaccionEnCurso().execute<{ resultado: ResultadoDeEliminarSinHistoria }>(
      sql`select cultivos.eliminar_plantacion(${id.valor}::uuid) as resultado`,
    );
    return resultado.rows[0]?.resultado ?? 'no_encontrado';
  }

  private async agregarParcelas(plantacion: Plantacion): Promise<void> {
    const filas = plantacion
      .instantanea()
      .parcelas.map((parcela) => mapeadorDePlantacion.parcelaAFila(plantacion, parcela));
    await transaccionEnCurso().insert(parcelasDePlantaciones).values(filas);
  }

  private async conParcelas(fila: typeof plantaciones.$inferSelect): Promise<Plantacion> {
    const parcelas = await transaccionEnCurso()
      .select()
      .from(parcelasDePlantaciones)
      .where(eq(parcelasDePlantaciones.plantacionId, fila.id));
    return mapeadorDePlantacion.aEntidad(fila, parcelas);
  }
}
