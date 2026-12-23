import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BajaVigente, RepositorioDeLiquidaciones } from '../../aplicacion/puertos/puertos-de-liquidaciones.js';
import type { ComponentesDelSaldoSinCartera } from '../../dominio/liquidacion/liquidacion-de-anulacion.js';
import type { LiquidacionDeDocumento } from '../../dominio/liquidacion/liquidacion-de-documento.js';
import { bajasSinCartera } from './bajas-sin-cartera.tablas.js';
import { liquidacionesDeDocumento } from './liquidaciones-de-documento.tablas.js';
import { componentesDelDocumento } from './saldos-sin-cartera.drizzle.js';

type Fila = typeof liquidacionesDeDocumento.$inferSelect;

const aEntidad = (fila: Fila): LiquidacionDeDocumento => ({
  id: fila.id,
  empresaId: fila.empresaId,
  documentoId: fila.documentoId,
  momento: fila.momento,
  clase: fila.clase,
  monto: aCentavos(fila.monto),
  cuentaBancariaId: fila.cuentaBancariaId,
  referencia: fila.referencia,
  motivoSinContraprestacion: fila.motivoSinContraprestacion,
  motivo: fila.motivo,
});

/** Las filas del documento, en el orden en que nacieron (el registro antes que la anulación). */
export async function liquidacionesDe(documentoId: string): Promise<LiquidacionDeDocumento[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(liquidacionesDeDocumento)
    .where(eq(liquidacionesDeDocumento.documentoId, documentoId))
    .orderBy(asc(liquidacionesDeDocumento.creadoEn), asc(liquidacionesDeDocumento.clase));
  return filas.map(aEntidad);
}

/** Liquidaciones por documento en PostgreSQL; RLS limita todo a la empresa de la transacción. */
export class RepositorioDeLiquidacionesDrizzle implements RepositorioDeLiquidaciones {
  async agregar(liquidaciones: readonly LiquidacionDeDocumento[]): Promise<void> {
    const filas = liquidaciones.map((l) => ({ ...l, monto: deCentavos(l.monto) }));
    await transaccionEnCurso().insert(liquidacionesDeDocumento).values(filas);
  }

  delDocumento(documentoId: string): Promise<LiquidacionDeDocumento[]> {
    return liquidacionesDe(documentoId);
  }

  componentesDelSaldo(documentoId: string): Promise<ComponentesDelSaldoSinCartera> {
    return componentesDelDocumento(documentoId);
  }

  async bajasVigentes(documentoId: string): Promise<BajaVigente[]> {
    const filas = await transaccionEnCurso()
      .select({ clase: bajasSinCartera.clase, monto: sql<string>`sum(${bajasSinCartera.monto})::text` })
      .from(bajasSinCartera)
      .where(and(eq(bajasSinCartera.documentoId, documentoId), eq(bajasSinCartera.estado, 'vigente')))
      .groupBy(bajasSinCartera.clase)
      .orderBy(bajasSinCartera.clase);
    return filas.map(({ clase, monto }) => ({ clase, montoCentavos: aCentavos(monto) }));
  }
}
