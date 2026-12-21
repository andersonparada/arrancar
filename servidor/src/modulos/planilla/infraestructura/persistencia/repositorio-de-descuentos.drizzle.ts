import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CierreDeDescuentos,
  DescuentoCambiado,
  RepositorioDeDescuentos,
} from '../../aplicacion/puertos/puertos-de-descuentos.js';
import type { DescuentoProgramado, DescuentoProgramadoId } from '../../dominio/descuento-programado.js';
import { mapeadorDeDescuento } from './descuento.mapeador.js';
import { descuentoCambiadoDe, type FilaDeCambio } from './fila-de-cambio-de-descuento.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

/** La tabla tiene seguridad por empresa, localidad y grupo (RLS): ninguna consulta filtra por ellas. */
export class RepositorioDeDescuentosDrizzle implements RepositorioDeDescuentos, CierreDeDescuentos {
  async buscar(id: DescuentoProgramadoId): Promise<DescuentoProgramado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(descuentosProgramados)
      .where(eq(descuentosProgramados.id, id.valor));
    return fila ? mapeadorDeDescuento.aEntidad(fila) : null;
  }

  async bloquear(id: DescuentoProgramadoId): Promise<DescuentoProgramado | null> {
    await transaccionEnCurso()
      .select({ id: descuentosProgramados.id })
      .from(descuentosProgramados)
      .where(eq(descuentosProgramados.id, id.valor))
      .for('update');
    return this.buscar(id);
  }

  async agregar(descuento: DescuentoProgramado): Promise<void> {
    await transaccionEnCurso().insert(descuentosProgramados).values(mapeadorDeDescuento.aFila(descuento));
  }

  async guardar(descuento: DescuentoProgramado): Promise<void> {
    const { id, empresaId, estado, motivo, ...cambios } = mapeadorDeDescuento.aFila(descuento);
    const delEstado = descuento.cambioElEstado() ? { estado, motivo } : {};
    await transaccionEnCurso()
      .update(descuentosProgramados)
      .set({ ...cambios, ...delEstado })
      .where(eq(descuentosProgramados.id, descuento.id.valor));
    void id;
    void empresaId;
  }

  async terminarCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCambio>(
      sql`select * from planilla.terminar_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map(descuentoCambiadoDe);
  }

  async cambiadosTrasCalcular(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantos: string }>(
      sql`select planilla.descuentos_cambiados_tras_calcular(${planillaId}::uuid) as cuantos`,
    );
    return Number(rows[0]?.cuantos ?? 0);
  }

  async reabrirCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCambio>(
      sql`select * from planilla.reabrir_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map(descuentoCambiadoDe);
  }
}
