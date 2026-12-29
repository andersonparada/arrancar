import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { movimientosDelCargoSql } from './movimientos-del-cargo.sql.js';
import type { MovimientosDeDocumentos } from '../../aplicacion/puertos/puertos-de-documentos.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';
import { castigos } from './castigos.tablas.js';
import { devolucionesDeSaldo } from './devoluciones.tablas.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';
import { unoPorUno } from '../../../core/compartido/aplicacion/concurrencia.js';

/** Lo que cuelga de un documento de la cartera y le impide darse de baja. La seguridad por empresa (RLS) limita las filas. */
export class MovimientosDeDocumentosDrizzle implements MovimientosDeDocumentos {
  async tieneMovimientosVigentes({ id, clase }: Pick<DocumentoPorCobrar, 'id' | 'clase'>): Promise<boolean> {
    const hallazgos = clase === 'cargo' ? await this.deUnCargo(id) : await this.deUnAbono(id);
    return hallazgos.some((filas) => filas.length > 0);
  }

  async movimientosDelCargo(cargoId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ movimiento: string }>(movimientosDelCargoSql(cargoId));
    return rows.map(({ movimiento }) => movimiento);
  }

  async compensacionDelCargo(cargoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ numero: cobros.referencia })
      .from(aplicacionesDeCobros)
      .innerJoin(cobros, eq(cobros.id, aplicacionesDeCobros.cobroId))
      .where(
        and(
          eq(aplicacionesDeCobros.cargoId, cargoId),
          eq(aplicacionesDeCobros.vigente, true),
          eq(cobros.forma, 'compensacion'),
        ),
      )
      .limit(1);
    return fila?.numero ?? null;
  }

  async soltarAplicacionesDelAbono(abonoId: string): Promise<number> {
    const soltadas = await transaccionEnCurso()
      .update(aplicacionesDeAbonos)
      .set({ vigente: false, actualizadoEn: new Date() })
      .where(and(eq(aplicacionesDeAbonos.abonoId, abonoId), eq(aplicacionesDeAbonos.vigente, true)))
      .returning({ id: aplicacionesDeAbonos.id });
    return soltadas.length;
  }

  private deUnCargo(cargoId: string) {
    const tx = transaccionEnCurso();
    const consultas = [
      ...this.pagosDeUnCargo(cargoId),
      tx
        .select({ id: castigos.id })
        .from(castigos)
        .where(and(eq(castigos.cargoId, cargoId), eq(castigos.estado, 'vigente')))
        .limit(1),
      tx
        .select({ id: ajustesDeSaldo.id })
        .from(ajustesDeSaldo)
        .where(and(eq(ajustesDeSaldo.documentoId, cargoId), eq(ajustesDeSaldo.estado, 'vigente')))
        .limit(1),
    ];
    return unoPorUno(consultas, (consulta) => consulta);
  }

  /** Lo que ya le bajó el saldo: cobros, notas y retenciones aplicadas. */
  private pagosDeUnCargo(cargoId: string) {
    const tx = transaccionEnCurso();
    return [
      tx
        .select({ id: aplicacionesDeCobros.id })
        .from(aplicacionesDeCobros)
        .where(and(eq(aplicacionesDeCobros.cargoId, cargoId), eq(aplicacionesDeCobros.vigente, true)))
        .limit(1),
      tx
        .select({ id: aplicacionesDeAbonos.id })
        .from(aplicacionesDeAbonos)
        .where(and(eq(aplicacionesDeAbonos.cargoId, cargoId), eq(aplicacionesDeAbonos.vigente, true)))
        .limit(1),
      tx
        .select({ id: retencionesAplicadas.id })
        .from(retencionesAplicadas)
        .where(and(eq(retencionesAplicadas.cargoId, cargoId), eq(retencionesAplicadas.vigente, true)))
        .limit(1),
    ];
  }

  private async deUnAbono(abonoId: string) {
    const devoluciones = await transaccionEnCurso()
      .select({ id: devolucionesDeSaldo.id })
      .from(devolucionesDeSaldo)
      .where(and(eq(devolucionesDeSaldo.abonoId, abonoId), eq(devolucionesDeSaldo.vigente, true)))
      .limit(1);
    return [devoluciones];
  }
}
