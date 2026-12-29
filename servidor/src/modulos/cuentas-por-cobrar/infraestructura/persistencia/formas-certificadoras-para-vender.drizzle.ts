import { and, asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FormaDeVenta, FormaDeVentaId } from '../../dominio/forma-de-venta.js';
import { mapeadorDeForma } from './forma-de-venta.mapeador.js';
import { formasDeVenta, formasPorCaja, formasPorUsuario } from './formas-de-venta.tablas.js';
import { RepositorioFormasDrizzle } from './repositorio-formas.drizzle.js';

/** Las formas con certificador, con su alcance de cajas y usuarios, para vender con ellas. */
export class FormasCertificadorasParaVenderDrizzle extends RepositorioFormasDrizzle {
  override async buscar(id: FormaDeVentaId): Promise<FormaDeVenta | null> {
    const tx = transaccionEnCurso();
    const [fila] = await tx
      .select()
      .from(formasDeVenta)
      .where(and(eq(formasDeVenta.id, id.valor), eq(formasDeVenta.modoFel, 'certificador')));
    if (!fila) return null;
    const cajas = await tx
      .select({ cajaId: formasPorCaja.cajaId, predeterminada: formasPorCaja.predeterminada })
      .from(formasPorCaja)
      .where(eq(formasPorCaja.formaId, id.valor))
      .orderBy(asc(formasPorCaja.cajaId));
    const usuarios = await tx
      .select({ usuarioId: formasPorUsuario.usuarioId })
      .from(formasPorUsuario)
      .where(eq(formasPorUsuario.formaId, id.valor));
    return mapeadorDeForma.aEntidad(fila, { cajas, usuarios: usuarios.map((u) => u.usuarioId) });
  }
}
