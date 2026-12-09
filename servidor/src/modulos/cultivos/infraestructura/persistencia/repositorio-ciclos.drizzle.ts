import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioCiclos } from '../../aplicacion/puertos/repositorio-ciclos.js';
import type { Ciclo, CicloId } from '../../dominio/ciclo.js';
import { mapeadorDeCiclo } from './ciclo.mapeador.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioCiclosDrizzle implements RepositorioCiclos {
  async buscarBloqueando(id: CicloId): Promise<Ciclo | null> {
    const [fila] = await transaccionEnCurso().select().from(ciclos).where(eq(ciclos.id, id.valor)).for('update');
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
    await transaccionEnCurso().delete(parcelasDeCiclos).where(eq(parcelasDeCiclos.cicloId, id.valor));
    await this.agregarParcelas(ciclo);
  }

  private async agregarParcelas(ciclo: Ciclo): Promise<void> {
    const filas = ciclo.instantanea().parcelas.map((parcela) => mapeadorDeCiclo.parcelaAFila(ciclo, parcela));
    await transaccionEnCurso().insert(parcelasDeCiclos).values(filas);
  }

  private async conParcelas(fila: typeof ciclos.$inferSelect): Promise<Ciclo> {
    const parcelas = await transaccionEnCurso()
      .select()
      .from(parcelasDeCiclos)
      .where(and(eq(parcelasDeCiclos.cicloId, fila.id)));
    return mapeadorDeCiclo.aEntidad(fila, parcelas);
  }
}
