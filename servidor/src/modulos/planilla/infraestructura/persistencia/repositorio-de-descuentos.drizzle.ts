import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CierreDeDescuentos, RepositorioDeDescuentos } from '../../aplicacion/puertos/puertos-de-descuentos.js';
import type { DescuentoProgramado, DescuentoProgramadoId } from '../../dominio/descuento-programado.js';
import { mapeadorDeDescuento } from './descuento.mapeador.js';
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
    // Un descuento que vuelve a vigente ya no lo cubre ninguna planilla (el check lo exige junto con el estado).
    const delEstado = descuento.cambioElEstado()
      ? { estado, motivo, ...(estado === 'vigente' ? { cubiertoEnPlanillaId: null } : {}) }
      : {};
    await transaccionEnCurso()
      .update(descuentosProgramados)
      .set({ ...cambios, ...delEstado })
      .where(eq(descuentosProgramados.id, descuento.id.valor));
    void id;
    void empresaId;
  }

  async terminarCubiertosPor(planillaId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ descuento_id: string }>(
      sql`select * from planilla.terminar_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map((fila) => fila.descuento_id);
  }

  async cambiadosTrasCalcular(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantos: string }>(
      sql`select planilla.descuentos_cambiados_tras_calcular(${planillaId}::uuid) as cuantos`,
    );
    return Number(rows[0]?.cuantos ?? 0);
  }

  async reabrirCubiertosPor(planillaId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ descuento_id: string }>(
      sql`select * from planilla.reabrir_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map((fila) => fila.descuento_id);
  }
}
