import { and, asc, eq, inArray, ne, notInArray, or, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CargoDeVenta,
  CobroDeVenta,
  VentasEnCartera,
} from '../../aplicacion/puertos/puertos-de-venta-en-cartera.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { castigos } from './castigos.tablas.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { ventas } from './ventas.tablas.js';

/** La venta vista desde la cartera: su cargo y sus recibos. Todo con la seguridad de la transacción (RLS). */
export class VentasEnCarteraDrizzle implements VentasEnCartera {
  /** Un candado por empresa y cliente hasta el fin de la transacción: dos ventas al fiado hacen cola. */
  async bloquearCredito(clienteId: string): Promise<void> {
    const llave = `credito:${contextoEnCurso().empresaId}:${clienteId}`;
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(${llave}, 0))`);
  }

  async agregarCargo({ totalCentavos, ...cargo }: CargoDeVenta): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(documentosDeCartera)
      .values({
        ...cargo,
        empresaId: contextoEnCurso().empresaId,
        origen: 'venta_de_control',
        clase: 'cargo',
        tipo: 'comprobante_interno',
        total: deCentavos(totalCentavos),
      })
      .returning({ id: documentosDeCartera.id });
    await transaccionEnCurso().update(ventas).set({ cargoId: fila!.id }).where(eq(ventas.id, cargo.ventaId));
    return fila!.id;
  }

  async anularCargo(cargoId: string, anulacion: { anuladoPor: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(documentosDeCartera)
      .set({
        estado: 'anulado',
        anuladoEn: sql`now()`,
        anuladoPor: anulacion.anuladoPor,
        motivoDeAnulacion: anulacion.motivo,
      })
      .where(eq(documentosDeCartera.id, cargoId));
  }

  cobrosDeLaVenta(ventaId: string): Promise<CobroDeVenta[]> {
    return this.leerCobros(ventaId, false);
  }

  bloquearCobros(ventaId: string): Promise<CobroDeVenta[]> {
    return this.leerCobros(ventaId, true);
  }

  private async leerCobros(ventaId: string, bloquear: boolean): Promise<CobroDeVenta[]> {
    const consulta = transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        numeroImpreso: cobros.numeroImpreso,
        estado: cobros.estado,
        monto: cobros.monto,
      })
      .from(cobros)
      .where(eq(cobros.ventaId, ventaId))
      .orderBy(asc(cobros.id));
    const filas = await (bloquear ? consulta.for('update') : consulta);
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }

  async movimientosAjenos(venta: { cargoId: string | null; cobroIds: readonly string[] }): Promise<string[]> {
    const recibos = await this.abonosAjenos(venta);
    const otros = venta.cargoId ? await this.otrosMovimientos(venta.cargoId) : [];
    return [...recibos, ...otros];
  }

  /** Recibos de otros cobros sobre el cargo, y recibos de la venta que abonaron otra deuda. */
  private async abonosAjenos({ cargoId, cobroIds }: { cargoId: string | null; cobroIds: readonly string[] }) {
    const delCargo = cargoId ? eq(aplicacionesDeCobros.cargoId, cargoId) : undefined;
    const propios = cobroIds.length > 0 ? [...cobroIds] : null;
    const deOtros = delCargo && (propios ? and(delCargo, notInArray(aplicacionesDeCobros.cobroId, propios)) : delCargo);
    const aOtraDeuda =
      propios &&
      and(
        inArray(aplicacionesDeCobros.cobroId, propios),
        cargoId ? ne(aplicacionesDeCobros.cargoId, cargoId) : undefined,
      );
    const condiciones = [deOtros, aOtraDeuda].filter((condicion) => condicion !== undefined && condicion !== null);
    if (condiciones.length === 0) return [];
    const filas = await transaccionEnCurso()
      .selectDistinct({ numero: cobros.numeroImpreso, forma: cobros.forma, referencia: cobros.referencia })
      .from(aplicacionesDeCobros)
      .innerJoin(cobros, eq(cobros.id, aplicacionesDeCobros.cobroId))
      .where(and(eq(aplicacionesDeCobros.vigente, true), or(...condiciones)));
    return filas.map(({ numero, forma, referencia }) =>
      forma === 'compensacion' ? `compensación ${referencia}` : `recibo ${numero}`,
    );
  }

  private async otrosMovimientos(cargoId: string): Promise<string[]> {
    const tx = transaccionEnCurso();
    const notas = await tx
      .select({ id: aplicacionesDeAbonos.id })
      .from(aplicacionesDeAbonos)
      .where(and(eq(aplicacionesDeAbonos.cargoId, cargoId), eq(aplicacionesDeAbonos.vigente, true)));
    const castigados = await tx
      .select({ id: castigos.id })
      .from(castigos)
      .where(and(eq(castigos.cargoId, cargoId), eq(castigos.estado, 'vigente')));
    // Los ajustes que dependen de un recibo se anulan con él; solo estorban los sueltos.
    const ajustes = await tx
      .select({ cobroId: ajustesDeSaldo.cobroId })
      .from(ajustesDeSaldo)
      .where(and(eq(ajustesDeSaldo.documentoId, cargoId), eq(ajustesDeSaldo.estado, 'vigente')));
    return [
      ...(notas.length > 0 ? ['una nota aplicada'] : []),
      ...(castigados.length > 0 ? ['un castigo'] : []),
      ...(ajustes.some((ajuste) => ajuste.cobroId === null) ? ['un ajuste de saldo'] : []),
    ];
  }
}
