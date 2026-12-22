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
    const fila = mapeadorDeDescuento.aFila(descuento);
    const { id, empresaId, estado, motivo, causaDelCierre, abonoQueCerroId, ...cambios } = fila;
    // Un descuento que vuelve a vigente ya no lo cubre ninguna planilla (el check lo exige junto con el estado). La causa
    // del cierre solo se escribe con el estado: la fija el cierre y la borra la reapertura.
    const delEstado = descuento.cambioElEstado()
      ? {
          estado,
          motivo,
          causaDelCierre,
          abonoQueCerroId,
          ...(estado === 'vigente' ? { cubiertoEnPlanillaId: null } : {}),
        }
      : {};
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

  async sobreElSaldo(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantos: string }>(
      sql`select planilla.descuentos_sobre_el_saldo(${planillaId}::uuid) as cuantos`,
    );
    return Number(rows[0]?.cuantos ?? 0);
  }

  async reabrirCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCambio>(
      sql`select * from planilla.reabrir_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map(descuentoCambiadoDe);
  }

  async hayCerradosDespuesDe(planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(
      sql`select planilla.hay_descuentos_cerrados_despues_de(${planillaId}::uuid) as hay`,
    );
    return rows[0]?.hay === true;
  }
}
