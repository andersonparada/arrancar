import { and, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PartidasDelTurno } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import type { ClaseDeMedio, PartidaDelTurno } from '../../dominio/esperado-del-turno.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';

const claseDelMedio = (medio: { esEfectivo: boolean; claveDeSistema: string | null }): ClaseDeMedio => {
  if (medio.esEfectivo) return 'efectivo';
  return medio.claveDeSistema === 'cheque' ? 'cheque' : 'otro';
};

/**
 * Lo vigente que entra y sale del turno (§5.2): los pagos de las ventas (ya netos del vuelto) y los movimientos de caja.
 * Los depósitos y traslados cuentan desde que salen, aunque estén en tránsito o se hayan rechazado: lo rechazado vuelve
 * por su contramovimiento. Los anulados no cuentan.
 */
export class PartidasDelTurnoDrizzle implements PartidasDelTurno {
  async de(turnoId: string): Promise<PartidaDelTurno[]> {
    return [...(await this.deVentas(turnoId)), ...(await this.deMovimientos(turnoId))];
  }

  private async deVentas(turnoId: string): Promise<PartidaDelTurno[]> {
    const filas = await transaccionEnCurso()
      .select({
        medioId: pagosDeVenta.medioId,
        esEfectivo: mediosDePago.esEfectivo,
        claveDeSistema: mediosDePago.claveDeSistema,
        total: sql<string>`sum(${pagosDeVenta.monto})`,
      })
      .from(pagosDeVenta)
      .innerJoin(mediosDePago, eq(mediosDePago.id, pagosDeVenta.medioId))
      .where(and(eq(pagosDeVenta.turnoId, turnoId), eq(pagosDeVenta.vigente, true)))
      .groupBy(pagosDeVenta.medioId, mediosDePago.esEfectivo, mediosDePago.claveDeSistema);
    return filas.map((fila) => ({
      origen: 'pago_de_venta',
      medioId: fila.medioId,
      clase: claseDelMedio(fila),
      montoEnCentavos: aCentavos(fila.total),
    }));
  }

  private async deMovimientos(turnoId: string): Promise<PartidaDelTurno[]> {
    const m = movimientosDeCaja;
    const filas = await transaccionEnCurso()
      .select({
        tipo: m.tipo,
        medioId: m.medioId,
        esEfectivo: mediosDePago.esEfectivo,
        claveDeSistema: mediosDePago.claveDeSistema,
        total: sql<string>`sum(${m.monto})`,
      })
      .from(m)
      .innerJoin(mediosDePago, eq(mediosDePago.id, m.medioId))
      .where(and(eq(m.turnoId, turnoId), eq(m.estado, 'vigente')))
      .groupBy(m.tipo, m.medioId, mediosDePago.esEfectivo, mediosDePago.claveDeSistema);
    return filas.map((fila) => ({
      origen: fila.tipo,
      medioId: fila.medioId,
      clase: claseDelMedio(fila),
      montoEnCentavos: aCentavos(fila.total),
    }));
  }
}
