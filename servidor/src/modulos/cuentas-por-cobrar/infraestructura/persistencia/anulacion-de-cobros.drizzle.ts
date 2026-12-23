import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteAnulado,
  AnulacionDeCobros,
  CobrosAnulados,
  DatosDeAnulacionDeCobro,
  ReciboPorAnular,
} from '../../aplicacion/puertos/puertos-de-venta-en-cartera.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';

export class AnulacionDeCobrosDrizzle implements AnulacionDeCobros {
  /** Bloqueados en orden de id: dos anulaciones a la vez del mismo pago hacen cola. */
  async delPago(cobroId: string): Promise<ReciboPorAnular[]> {
    const [cobro] = await transaccionEnCurso()
      .select({ grupo: cobros.grupoDePagoId })
      .from(cobros)
      .where(eq(cobros.id, cobroId));
    if (!cobro) return [];
    const filas = await transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        clienteId: cobros.clienteId,
        numeroImpreso: cobros.numeroImpreso,
        estado: cobros.estado,
        monto: cobros.monto,
        movimientoDeCajaId: cobros.movimientoDeCajaId,
        pagoDeVentaId: cobros.pagoDeVentaId,
      })
      .from(cobros)
      .where(cobro.grupo ? eq(cobros.grupoDePagoId, cobro.grupo) : eq(cobros.id, cobroId))
      .orderBy(asc(cobros.id))
      .for('update');
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }

  async anular(cobroIds: readonly string[], datos: DatosDeAnulacionDeCobro): Promise<CobrosAnulados> {
    const ids = [...cobroIds];
    const tx = transaccionEnCurso();
    await tx
      .update(cobros)
      .set({
        estado: 'anulado',
        anuladoEn: sql`now()`,
        anuladoPor: datos.anuladoPor,
        motivoDeAnulacion: datos.motivo,
        fechaDeAnulacion: datos.fecha,
      })
      .where(inArray(cobros.id, ids));
    const soltadas = await tx
      .update(aplicacionesDeCobros)
      .set({ vigente: false })
      .where(and(inArray(aplicacionesDeCobros.cobroId, ids), eq(aplicacionesDeCobros.vigente, true)))
      .returning({ cargoId: aplicacionesDeCobros.cargoId });
    const ajustes = await this.anularAjustes(ids, datos);
    return { cargoIds: [...new Set(soltadas.map((fila) => fila.cargoId))], ajustes };
  }

  /** Incluye los que un traslado de deuda dejó en la factura: conservan su `cobro_id` (§24.8-G). */
  private async anularAjustes(cobroIds: string[], datos: DatosDeAnulacionDeCobro): Promise<AjusteAnulado[]> {
    const donde = and(inArray(ajustesDeSaldo.cobroId, cobroIds), eq(ajustesDeSaldo.estado, 'vigente'));
    const vigentes = await transaccionEnCurso()
      .select({
        id: ajustesDeSaldo.id,
        documentoId: ajustesDeSaldo.documentoId,
        monto: ajustesDeSaldo.monto,
        fecha: ajustesDeSaldo.fecha,
        motivo: ajustesDeSaldo.motivo,
      })
      .from(ajustesDeSaldo)
      .where(donde)
      .for('update');
    if (vigentes.length === 0) return [];
    await transaccionEnCurso()
      .update(ajustesDeSaldo)
      .set({ estado: 'anulado', anuladoEn: sql`now()`, anuladoPor: datos.anuladoPor, motivoDeAnulacion: datos.motivo })
      .where(donde);
    return vigentes;
  }
}
