import { and, asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioFormas } from '../../aplicacion/puertos/puertos-de-formas.js';
import type { FormaDeVenta, FormaDeVentaId } from '../../dominio/forma-de-venta.js';
import { mapeadorDeForma } from './forma-de-venta.mapeador.js';
import { formasDeVenta, formasPorCaja, formasPorUsuario } from './formas-de-venta.tablas.js';
import { SOLO_FORMAS_DEL_USUARIO } from './solo-formas-del-usuario.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioFormasDrizzle implements RepositorioFormas {
  async buscar(id: FormaDeVentaId): Promise<FormaDeVenta | null> {
    const tx = transaccionEnCurso();
    const [fila] = await tx
      .select()
      .from(formasDeVenta)
      .where(and(eq(formasDeVenta.id, id.valor), SOLO_FORMAS_DEL_USUARIO));
    if (!fila) return null;
    const cajas = await tx
      .select({ cajaId: formasPorCaja.cajaId, predeterminada: formasPorCaja.predeterminada })
      .from(formasPorCaja)
      .where(eq(formasPorCaja.formaId, id.valor))
      .orderBy(asc(formasPorCaja.cajaId));
    const usuarios = await tx
      .select({ usuarioId: formasPorUsuario.usuarioId })
      .from(formasPorUsuario)
      .where(eq(formasPorUsuario.formaId, id.valor))
      .orderBy(asc(formasPorUsuario.usuarioId));
    return mapeadorDeForma.aEntidad(fila, { cajas, usuarios: usuarios.map((u) => u.usuarioId) });
  }

  async agregar(forma: FormaDeVenta): Promise<void> {
    await transaccionEnCurso().insert(formasDeVenta).values(mapeadorDeForma.aFila(forma));
    await this.escribirAlcance(forma);
  }

  async guardar(forma: FormaDeVenta): Promise<void> {
    const tx = transaccionEnCurso();
    await tx.update(formasDeVenta).set(mapeadorDeForma.aFila(forma)).where(eq(formasDeVenta.id, forma.id.valor));
    await tx.delete(formasPorCaja).where(eq(formasPorCaja.formaId, forma.id.valor));
    await tx.delete(formasPorUsuario).where(eq(formasPorUsuario.formaId, forma.id.valor));
    await this.escribirAlcance(forma);
  }

  async eliminar(forma: FormaDeVenta): Promise<void> {
    await transaccionEnCurso().delete(formasDeVenta).where(eq(formasDeVenta.id, forma.id.valor));
  }

  /** Las cajas y los usuarios de la forma, tal como están en la entidad. */
  private async escribirAlcance(forma: FormaDeVenta): Promise<void> {
    const tx = transaccionEnCurso();
    const { id, empresaId, cajas, usuarios } = forma.instantanea();
    const llaves = { formaId: id.valor, empresaId: empresaId.valor };
    if (cajas.length > 0) await tx.insert(formasPorCaja).values(cajas.map((caja) => ({ ...llaves, ...caja })));
    if (usuarios.length > 0) {
      await tx.insert(formasPorUsuario).values(usuarios.map((usuarioId) => ({ ...llaves, usuarioId })));
    }
  }
}
