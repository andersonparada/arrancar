import { eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeDivisiones } from '../../aplicacion/puertos/divisiones.js';
import type { DivisionDeCiclo, DivisionId } from '../../dominio/division-de-ciclo.js';
import { mapeadorDeDivision } from './division.mapeador.js';
import { divisionesDeCiclo, renglonesDeDivision } from './divisiones-de-ciclo.tablas.js';

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeDivisionesDrizzle implements RepositorioDeDivisiones {
  async buscarBloqueando(id: DivisionId): Promise<DivisionDeCiclo | null> {
    const bd = transaccionEnCurso();
    const [fila] = await bd.select().from(divisionesDeCiclo).where(eq(divisionesDeCiclo.id, id.valor)).for('update');
    if (!fila) return null;
    const renglones = await bd.select().from(renglonesDeDivision).where(eq(renglonesDeDivision.divisionId, id.valor));
    return mapeadorDeDivision.aEntidad(fila, renglones);
  }

  async agregar(division: DivisionDeCiclo): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.insert(divisionesDeCiclo).values(mapeadorDeDivision.aFila(division));
    const renglones = mapeadorDeDivision.aFilasDeRenglones(division);
    if (renglones.length > 0) await bd.insert(renglonesDeDivision).values(renglones);
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(division: DivisionDeCiclo): Promise<void> {
    const { id, estado, anulacion } = division.instantanea();
    await transaccionEnCurso()
      .update(divisionesDeCiclo)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(divisionesDeCiclo.id, id.valor));
  }
}
