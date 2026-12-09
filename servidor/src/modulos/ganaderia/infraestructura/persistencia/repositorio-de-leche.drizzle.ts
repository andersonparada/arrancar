import { asc, eq } from 'drizzle-orm';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ControlGuardado,
  RepositorioControlesLecheros,
  OrdenoGuardado,
  RepositorioOrdenos,
} from '../../aplicacion/puertos/repositorio-de-leche.js';
import type { ControlLechero, ControlLecheroId } from '../../dominio/control-lechero.js';
import type { Ordeno, OrdenoId } from '../../dominio/ordeno.js';
import { controlesLecheros } from './controles-lecheros.tablas.js';
import { mapeadorDeControlLechero, mapeadorDeOrdeno } from './ordeno.mapeador.js';
import { entregasDeLeche, ordenos } from './ordenos.tablas.js';

/**
 * Las tablas tienen seguridad por empresa y por la finca del ordeño (RLS): ninguna consulta necesita filtrar por
 * ellas. Las entregas se reemplazan completas al corregir el ordeño.
 */
export class RepositorioOrdenosDrizzle implements RepositorioOrdenos {
  async buscar(id: OrdenoId): Promise<Ordeno | null> {
    const tx = transaccionEnCurso();
    const [fila] = await tx.select().from(ordenos).where(eq(ordenos.id, id.valor));
    if (!fila) return null;
    const entregas = await tx
      .select()
      .from(entregasDeLeche)
      .where(eq(entregasDeLeche.ordenoId, id.valor))
      .orderBy(asc(entregasDeLeche.creadoEn), asc(entregasDeLeche.id));
    return mapeadorDeOrdeno.aEntidad(fila, entregas);
  }

  async buscarPorClave(claveDeCaptura: string): Promise<OrdenoGuardado | null> {
    const [fila] = await transaccionEnCurso().select().from(ordenos).where(eq(ordenos.claveDeCaptura, claveDeCaptura));
    return fila ? { ordeno: await this.buscarCompleto(fila.id), registradoPor: fila.creadoPor } : null;
  }

  /** `on conflict do nothing` no aborta la transacción: quien llama decide si fue un reintento o un día repetido. */
  async agregar(ordeno: Ordeno): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(ordenos)
      .values(mapeadorDeOrdeno.aFila(ordeno))
      .onConflictDoNothing()
      .returning({ id: ordenos.id });
    if (filas.length === 0) return false;
    await this.insertarEntregas(ordeno);
    return true;
  }

  async guardar(ordeno: Ordeno): Promise<void> {
    const { id, ...datos } = mapeadorDeOrdeno.aFila(ordeno);
    const tx = transaccionEnCurso();
    await tx.delete(entregasDeLeche).where(eq(entregasDeLeche.ordenoId, ordeno.id.valor));
    await tx.update(ordenos).set(datos).where(eq(ordenos.id, ordeno.id.valor));
    await this.insertarEntregas(ordeno);
  }

  async eliminar(ordeno: Ordeno): Promise<void> {
    const tx = transaccionEnCurso();
    await tx.delete(entregasDeLeche).where(eq(entregasDeLeche.ordenoId, ordeno.id.valor));
    await tx.delete(ordenos).where(eq(ordenos.id, ordeno.id.valor));
  }

  private async buscarCompleto(id: string): Promise<Ordeno> {
    return (await this.buscar(Identificador.desde(id))) as Ordeno;
  }

  private async insertarEntregas(ordeno: Ordeno): Promise<void> {
    const filas = mapeadorDeOrdeno.aFilasDeEntregas(ordeno);
    if (filas.length > 0) await transaccionEnCurso().insert(entregasDeLeche).values(filas);
  }
}

/** Seguridad por empresa y por la finca de la hembra (RLS de padre): ninguna consulta necesita filtrar por ellas. */
export class RepositorioControlesLecherosDrizzle implements RepositorioControlesLecheros {
  async buscar(id: ControlLecheroId): Promise<ControlLechero | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(controlesLecheros)
      .where(eq(controlesLecheros.id, id.valor));
    return fila ? mapeadorDeControlLechero.aEntidad(fila) : null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<ControlGuardado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(controlesLecheros)
      .where(eq(controlesLecheros.claveDeCaptura, claveDeCaptura));
    return fila ? { control: mapeadorDeControlLechero.aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  /** `on conflict do nothing` no aborta la transacción: quien llama decide si fue un reintento o un día repetido. */
  async agregar(control: ControlLechero): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(controlesLecheros)
      .values(mapeadorDeControlLechero.aFila(control))
      .onConflictDoNothing()
      .returning({ id: controlesLecheros.id });
    return filas.length > 0;
  }

  async guardar(control: ControlLechero): Promise<void> {
    const { id, ...datos } = mapeadorDeControlLechero.aFila(control);
    await transaccionEnCurso().update(controlesLecheros).set(datos).where(eq(controlesLecheros.id, control.id.valor));
  }

  async eliminar(control: ControlLechero): Promise<void> {
    await transaccionEnCurso().delete(controlesLecheros).where(eq(controlesLecheros.id, control.id.valor));
  }
}
