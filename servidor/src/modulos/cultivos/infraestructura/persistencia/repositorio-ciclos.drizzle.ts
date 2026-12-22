import { violoLaLlaveDe } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { ParcelaConCosechasNoVistas } from '../../dominio/errores-de-labores.js';
import { and, eq, inArray, isNull, ne, notInArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioCiclos, ResultadoDeEliminarSinHistoria } from '../../aplicacion/puertos/repositorio-ciclos.js';
import type { Ciclo, CicloId } from '../../dominio/ciclo.js';
import { mapeadorDeCiclo } from './ciclo.mapeador.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';

/** Borra las parcelas que salen del ciclo. @throws ParcelaConCosechasNoVistas si la llave de sus cosechas lo impide. */
async function quitarParcelas(cicloId: string, quedan: string[]): Promise<void> {
  try {
    await transaccionEnCurso()
      .delete(parcelasDeCiclos)
      .where(and(eq(parcelasDeCiclos.cicloId, cicloId), notInArray(parcelasDeCiclos.parcelaId, quedan)));
  } catch (error) {
    if (violoLaLlaveDe(error, 'cosechas_parcela_del_ciclo_fk')) throw new ParcelaConCosechasNoVistas();
    throw error;
  }
}

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioCiclosDrizzle implements RepositorioCiclos {
  async buscarBloqueando(id: CicloId): Promise<Ciclo | null> {
    const [fila] = await transaccionEnCurso().select().from(ciclos).where(eq(ciclos.id, id.valor)).for('update');
    return fila ? this.conParcelas(fila) : null;
  }

  async buscar(id: CicloId): Promise<Ciclo | null> {
    const [fila] = await transaccionEnCurso().select().from(ciclos).where(eq(ciclos.id, id.valor));
    return fila ? this.conParcelas(fila) : null;
  }

  async buscarPorCodigo(codigo: string): Promise<Ciclo | null> {
    const [fila] = await transaccionEnCurso().select().from(ciclos).where(eq(ciclos.codigo, codigo)).for('update');
    return fila ? this.conParcelas(fila) : null;
  }

  async agregar(ciclo: Ciclo): Promise<void> {
    await transaccionEnCurso().insert(ciclos).values(mapeadorDeCiclo.aFila(ciclo));
    await this.agregarParcelas(ciclo);
  }

  async guardar(ciclo: Ciclo): Promise<void> {
    const { id, anulacion } = ciclo.instantanea();
    const {
      id: _id,
      empresaId: _empresaId,
      codigo: _codigo,
      clase: _clase,
      localidadId: _l,
      cultivoId: _c,
      ...cambios
    } = mapeadorDeCiclo.aFila(ciclo);
    const quienAnula = anulacion ? { anuladoEn: new Date(), anuladoPor: sql`${deLaTransaccion.usuario()}` } : {};
    await transaccionEnCurso()
      .update(ciclos)
      .set({ ...cambios, ...quienAnula })
      .where(eq(ciclos.id, id.valor));
    await this.reemplazarParcelas(ciclo);
  }

  async eliminarSinHistoria(id: CicloId): Promise<ResultadoDeEliminarSinHistoria> {
    const resultado = await transaccionEnCurso().execute<{ resultado: ResultadoDeEliminarSinHistoria }>(
      sql`select cultivos.eliminar_ciclo(${id.valor}::uuid) as resultado`,
    );
    return resultado.rows[0]?.resultado ?? 'no_encontrado';
  }

  private async agregarParcelas(ciclo: Ciclo): Promise<void> {
    const filas = ciclo.instantanea().parcelas.map((parcela) => mapeadorDeCiclo.parcelaAFila(ciclo, parcela));
    await transaccionEnCurso().insert(parcelasDeCiclos).values(filas);
  }

  /**
   * Deja en la base las parcelas de la entidad sin borrar las que se quedan: las labores apuntan a ellas con una llave
   * y borrar y volver a escribir la rompería. Solo se borran las que salieron del ciclo.
   */
  private async reemplazarParcelas(ciclo: Ciclo): Promise<void> {
    const { id, parcelas } = ciclo.instantanea();
    const bd = transaccionEnCurso();
    const quedan = parcelas.map((parcela) => parcela.parcelaId);
    await quitarParcelas(id.valor, quedan);
    for (const parcela of parcelas) {
      const { cicloId, parcelaId, empresaId, localidadId, ...datos } = mapeadorDeCiclo.parcelaAFila(ciclo, parcela);
      await bd
        .insert(parcelasDeCiclos)
        .values({ cicloId, parcelaId, empresaId, localidadId, ...datos })
        .onConflictDoUpdate({ target: [parcelasDeCiclos.cicloId, parcelasDeCiclos.parcelaId], set: datos });
    }
  }

  private async conParcelas(fila: typeof ciclos.$inferSelect): Promise<Ciclo> {
    const parcelas = await transaccionEnCurso()
      .select()
      .from(parcelasDeCiclos)
      .where(and(eq(parcelasDeCiclos.cicloId, fila.id)));
    const ciclo = mapeadorDeCiclo.aEntidad(fila, parcelas);
    if (fila.fechaDeCierreRevertido === null) return ciclo;
    return ciclo.conOcupanteNuevoDesde(
      await this.ocupanteNuevoDesde(
        fila,
        parcelas.map((p) => p.parcelaId),
      ),
    );
  }

  /** La siembra más temprana, posterior a la de este ciclo, de otro ciclo planificado o en curso en sus parcelas (solo lee ciclos). */
  private async ocupanteNuevoDesde(fila: typeof ciclos.$inferSelect, parcelaIds: string[]): Promise<string | null> {
    if (parcelaIds.length === 0) return null;
    const inicio = sql<string>`coalesce(${ciclos.fechaDeSiembra}, ${ciclos.fechaDeSiembraPlaneada})`;
    const propio = fila.fechaDeSiembra ?? fila.fechaDeSiembraPlaneada;
    const [primero] = await transaccionEnCurso()
      .select({ desde: sql<string | null>`min(${inicio})` })
      .from(parcelasDeCiclos)
      .innerJoin(ciclos, eq(parcelasDeCiclos.cicloId, ciclos.id))
      .where(
        and(
          inArray(parcelasDeCiclos.parcelaId, parcelaIds),
          ne(ciclos.id, fila.id),
          isNull(ciclos.asociadoACicloId),
          inArray(ciclos.estado, ['planificado', 'en_curso']),
          sql`${inicio} > ${propio}`,
        ),
      );
    return primero?.desde ?? null;
  }
}
