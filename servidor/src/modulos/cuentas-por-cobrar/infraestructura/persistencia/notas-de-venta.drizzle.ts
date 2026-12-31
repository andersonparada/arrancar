import { asc, desc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import type {
  CambiosDeLaNota,
  ConceptosDeIngresoActivos,
  NotaDeVentaGuardada,
  NotaDeVentaNueva,
  NotasDeVenta,
} from '../../aplicacion/puertos/puertos-de-notas-de-venta.js';
import { notasDeVenta } from './notas-de-venta.tablas.js';

type Fila = typeof notasDeVenta.$inferSelect;

const aNota = ({ monto, creadoEn, ...fila }: Fila): NotaDeVentaGuardada => ({
  ...{ id: fila.id, ventaId: fila.ventaId, cajaId: fila.cajaId, claseDeCaja: fila.claseDeCaja },
  ...{ clase: fila.clase, tipoDte: fila.tipoDte, conceptoDeIngresoId: fila.conceptoDeIngresoId },
  ...{ motivo: fila.motivo, interes: fila.interes, solicitudId: fila.solicitudId, lineaId: fila.lineaId },
  ...{ estado: fila.estado, rechazo: fila.rechazo, creadaEn: creadoEn, montoCentavos: aCentavos(monto) },
  documentoId: fila.documentoId,
});

export class NotasDeVentaDrizzle implements NotasDeVenta {
  async crear({ montoCentavos, ...nota }: NotaDeVentaNueva): Promise<void> {
    await transaccionEnCurso()
      .insert(notasDeVenta)
      .values({ ...nota, monto: deCentavos(montoCentavos) });
  }

  async porId(id: string): Promise<NotaDeVentaGuardada | null> {
    const [fila] = await transaccionEnCurso().select().from(notasDeVenta).where(eq(notasDeVenta.id, id));
    return fila ? aNota(fila) : null;
  }

  async porClave(claveDeIdempotencia: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: notasDeVenta.id, hash: notasDeVenta.hashDelContenido })
      .from(notasDeVenta)
      .where(eq(notasDeVenta.claveDeIdempotencia, claveDeIdempotencia));
    return fila ? { id: fila.id, hashDelContenido: fila.hash! } : null;
  }

  async deLaVenta(ventaId: string): Promise<NotaDeVentaGuardada[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(notasDeVenta)
      .where(eq(notasDeVenta.ventaId, ventaId))
      .orderBy(desc(notasDeVenta.creadoEn));
    return filas.map(aNota);
  }

  async anotar(id: string, cambios: CambiosDeLaNota): Promise<void> {
    await transaccionEnCurso().update(notasDeVenta).set(cambios).where(eq(notasDeVenta.id, id));
  }

  /** Con la función de la base: la seguridad por caja escondería la nota a quien no tiene la de la venta. */
  async cargosConInteresEnTramite(cargoIds: readonly string[]): Promise<string[]> {
    if (cargoIds.length === 0) return [];
    const lista = sql.join(
      cargoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute<{ cargo: string }>(
      sql`select cargo from cuentas_por_cobrar.cargos_con_interes_en_nota(array[${lista}]) as cargo`,
    );
    return rows.map((fila) => fila.cargo);
  }
}

export class ConceptosDeIngresoActivosDrizzle implements ConceptosDeIngresoActivos {
  listar() {
    return transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id, nombre: conceptosDeIngreso.nombre })
      .from(conceptosDeIngreso)
      .where(eq(conceptosDeIngreso.activo, true))
      .orderBy(asc(conceptosDeIngreso.nombre));
  }
}
