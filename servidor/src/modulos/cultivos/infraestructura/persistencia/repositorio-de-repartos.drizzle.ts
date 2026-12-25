import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeRepartos } from '../../aplicacion/puertos/repartos.js';
import type { Reparto, RepartoId } from '../../dominio/reparto.js';
import { mapeadorDeReparto } from './reparto.mapeador.js';
import { lineasDeReparto, repartos } from './repartos.tablas.js';

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeRepartosDrizzle implements RepositorioDeRepartos {
  async buscarBloqueando(id: RepartoId): Promise<Reparto | null> {
    const bd = transaccionEnCurso();
    const [fila] = await bd.select().from(repartos).where(eq(repartos.id, id.valor)).for('update');
    if (!fila) return null;
    const lineas = await bd.select().from(lineasDeReparto).where(eq(lineasDeReparto.repartoId, id.valor));
    return mapeadorDeReparto.aEntidad(fila, lineas);
  }

  /** `creadoEn` es la hora de guardarlo, ya con el candado de la bolsa, y no la de inicio de la transacción. */
  async agregar(reparto: Reparto): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.insert(repartos).values({ ...mapeadorDeReparto.aFila(reparto), creadoEn: sql`clock_timestamp()` });
    const lineas = mapeadorDeReparto.aFilasDeLineas(reparto);
    if (lineas.length > 0) await bd.insert(lineasDeReparto).values(lineas);
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(reparto: Reparto): Promise<void> {
    const { id, estado, anulacion } = reparto.instantanea();
    await transaccionEnCurso()
      .update(repartos)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(repartos.id, id.valor));
  }

  async existeVigente(filtro: { localidadId: string; mes: string; deCierre: boolean }): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: repartos.id })
      .from(repartos)
      .where(
        and(
          eq(repartos.localidadId, filtro.localidadId),
          eq(repartos.mes, filtro.mes),
          eq(repartos.deCierre, filtro.deCierre),
          eq(repartos.estado, 'vigente'),
        ),
      );
    return fila !== undefined;
  }
}
