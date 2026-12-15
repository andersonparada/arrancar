import { asc, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeCosechas } from '../../aplicacion/puertos/cosechas.js';
import type { Cosecha, CosechaId } from '../../dominio/cosecha.js';
import { mapeadorDeCosecha } from './cosecha.mapeador.js';
import { cosechas } from './cosechas.tablas.js';
import { renglonesDeCosecha } from './renglones-de-cosecha.tablas.js';

/** Las tablas tienen seguridad por empresa, localidad y bodega (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeCosechasDrizzle implements RepositorioDeCosechas {
  async buscarBloqueando(id: CosechaId): Promise<Cosecha | null> {
    const bd = transaccionEnCurso();
    const [fila] = await bd.select().from(cosechas).where(eq(cosechas.id, id.valor)).for('update');
    if (!fila) return null;
    const renglones = await bd
      .select()
      .from(renglonesDeCosecha)
      .where(eq(renglonesDeCosecha.cosechaId, fila.id))
      .orderBy(asc(renglonesDeCosecha.creadoEn), asc(renglonesDeCosecha.id));
    return mapeadorDeCosecha.aEntidad(fila, renglones);
  }

  async agregar(cosecha: Cosecha): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.insert(cosechas).values(mapeadorDeCosecha.aFila(cosecha));
    await bd.insert(renglonesDeCosecha).values(mapeadorDeCosecha.renglonesAFilas(cosecha));
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(cosecha: Cosecha): Promise<void> {
    const { id, estado, anulacion } = cosecha.instantanea();
    await transaccionEnCurso()
      .update(cosechas)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(cosechas.id, id.valor));
  }
}
