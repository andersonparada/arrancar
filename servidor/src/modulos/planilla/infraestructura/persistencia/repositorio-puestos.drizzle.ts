import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioPuestos } from '../../aplicacion/puertos/repositorio-puestos.js';
import type { Puesto, PuestoId } from '../../dominio/puesto.js';
import { conceptosDePuesto } from './conceptos-de-puesto.tablas.js';
import { conceptoDePuestoDe, mapeadorDePuesto } from './puesto.mapeador.js';
import { puestos } from './puestos.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioPuestosDrizzle implements RepositorioPuestos {
  async buscar(id: PuestoId): Promise<Puesto | null> {
    const [fila] = await transaccionEnCurso().select().from(puestos).where(eq(puestos.id, id.valor));
    if (!fila) return null;
    const conceptos = await transaccionEnCurso()
      .select()
      .from(conceptosDePuesto)
      .where(eq(conceptosDePuesto.puestoId, id.valor));
    return mapeadorDePuesto.aEntidad(fila, conceptos.map(conceptoDePuestoDe));
  }

  async agregar(puesto: Puesto): Promise<void> {
    await transaccionEnCurso().insert(puestos).values(mapeadorDePuesto.aFila(puesto));
    await this.escribirConceptos(puesto);
  }

  async guardar(puesto: Puesto): Promise<void> {
    await transaccionEnCurso()
      .update(puestos)
      .set(mapeadorDePuesto.aFila(puesto))
      .where(eq(puestos.id, puesto.id.valor));
    await transaccionEnCurso().delete(conceptosDePuesto).where(eq(conceptosDePuesto.puestoId, puesto.id.valor));
    await this.escribirConceptos(puesto);
  }

  async eliminar(puesto: Puesto): Promise<void> {
    await transaccionEnCurso().delete(puestos).where(eq(puestos.id, puesto.id.valor));
  }

  private async escribirConceptos(puesto: Puesto): Promise<void> {
    const filas = mapeadorDePuesto.aFilasDeConceptos(puesto);
    if (filas.length > 0) await transaccionEnCurso().insert(conceptosDePuesto).values(filas);
  }
}
