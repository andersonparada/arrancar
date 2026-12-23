import { eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDePerdidas } from '../../aplicacion/puertos/perdidas.js';
import type { Perdida, PerdidaId } from '../../dominio/perdida.js';
import { mapeadorDePerdida } from './perdida.mapeador.js';
import { perdidasDeParcelas } from './perdidas-de-parcelas.tablas.js';
import { perdidas } from './perdidas.tablas.js';

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDePerdidasDrizzle implements RepositorioDePerdidas {
  async buscarBloqueando(id: PerdidaId): Promise<Perdida | null> {
    const bd = transaccionEnCurso();
    const [fila] = await bd.select().from(perdidas).where(eq(perdidas.id, id.valor)).for('update');
    if (!fila) return null;
    const parcelas = await bd.select().from(perdidasDeParcelas).where(eq(perdidasDeParcelas.perdidaId, fila.id));
    return mapeadorDePerdida.aEntidad(fila, parcelas);
  }

  async guardarActa(perdida: Perdida): Promise<void> {
    const { id, acta, soporte, referenciaDelSoporte } = perdida.instantanea();
    await transaccionEnCurso()
      .update(perdidas)
      .set({ archivoId: acta?.archivoId, archivoSha256: acta?.sha256, soporte, referenciaDelSoporte })
      .where(eq(perdidas.id, id.valor));
  }

  async agregar(perdida: Perdida): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.insert(perdidas).values(mapeadorDePerdida.aFila(perdida));
    await bd.insert(perdidasDeParcelas).values(mapeadorDePerdida.parcelasAFilas(perdida));
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(perdida: Perdida): Promise<void> {
    const { id, estado, anulacion } = perdida.instantanea();
    await transaccionEnCurso()
      .update(perdidas)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(perdidas.id, id.valor));
  }
}
