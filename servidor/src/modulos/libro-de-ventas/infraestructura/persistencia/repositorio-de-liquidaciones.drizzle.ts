import { and, asc, eq, sql, type AnyColumn } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeLiquidaciones } from '../../aplicacion/puertos/puertos-de-liquidaciones.js';
import type { ComponentesDelSaldoSinCartera } from '../../dominio/liquidacion/liquidacion-de-anulacion.js';
import type { LiquidacionDeDocumento } from '../../dominio/liquidacion/liquidacion-de-documento.js';
import { bajasSinCartera } from './bajas-sin-cartera.tablas.js';
import { documentos } from './documentos.tablas.js';
import { liquidacionesDeDocumento } from './liquidaciones-de-documento.tablas.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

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

const suma = (columna: AnyColumn) => sql<string>`coalesce(sum(${columna}), 0)::text`;

/** Liquidaciones por documento en PostgreSQL; RLS limita todo a la empresa de la transacción. */
export class RepositorioDeLiquidacionesDrizzle implements RepositorioDeLiquidaciones {
  async agregar(liquidaciones: readonly LiquidacionDeDocumento[]): Promise<void> {
    const filas = liquidaciones.map((l) => ({ ...l, monto: deCentavos(l.monto) }));
    await transaccionEnCurso().insert(liquidacionesDeDocumento).values(filas);
  }

  delDocumento(documentoId: string): Promise<LiquidacionDeDocumento[]> {
    return liquidacionesDe(documentoId);
  }

  async componentesDelSaldo(documentoId: string): Promise<ComponentesDelSaldoSinCartera> {
    const [porCobrar, liquidadoAlRegistrar, total, bajasVigentes, rebajasDeNotas, retencionesVigentes] =
      await Promise.all([
        this.delRegistro(documentoId, 'por_cobrar_sin_cartera'),
        this.delRegistro(documentoId),
        this.totalDelDocumento(documentoId),
        this.bajasVigentes(documentoId),
        this.rebajasDeNotas(documentoId),
        this.retencionesVigentes(documentoId),
      ]);
    return {
      porCobrar,
      bajasVigentes,
      rebajasDeNotas,
      retencionesVigentes,
      retencionesAlRegistrar: Math.max(0, total - liquidadoAlRegistrar),
    };
  }

  /** Lo que sumó el registro del documento, de una clase o de todas. */
  private async delRegistro(documentoId: string, clase?: string): Promise<number> {
    const tabla = liquidacionesDeDocumento;
    const condiciones = [eq(tabla.documentoId, documentoId), eq(tabla.momento, 'registro')];
    if (clase) condiciones.push(eq(tabla.clase, clase as Fila['clase']));
    const [fila] = await transaccionEnCurso()
      .select({ total: suma(tabla.monto) })
      .from(tabla)
      .where(and(...condiciones));
    return aCentavos(fila!.total);
  }

  private async totalDelDocumento(documentoId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: documentos.total })
      .from(documentos)
      .where(eq(documentos.id, documentoId));
    return aCentavos(fila?.total ?? '0');
  }

  private async bajasVigentes(documentoId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: suma(bajasSinCartera.monto) })
      .from(bajasSinCartera)
      .where(and(eq(bajasSinCartera.documentoId, documentoId), eq(bajasSinCartera.estado, 'vigente')));
    return aCentavos(fila!.total);
  }

  /** Lo que rebajaron las notas vigentes que corrigen al documento con `rebaja_por_cobrar_sin_cartera`. */
  private async rebajasDeNotas(documentoId: string): Promise<number> {
    const tabla = liquidacionesDeDocumento;
    const [fila] = await transaccionEnCurso()
      .select({ total: suma(tabla.monto) })
      .from(tabla)
      .innerJoin(documentos, and(eq(documentos.id, tabla.documentoId), eq(documentos.empresaId, tabla.empresaId)))
      .where(
        and(
          eq(documentos.documentoAfectadoId, documentoId),
          eq(documentos.estado, 'vigente'),
          eq(tabla.momento, 'registro'),
          eq(tabla.clase, 'rebaja_por_cobrar_sin_cartera'),
        ),
      );
    return aCentavos(fila!.total);
  }

  private async retencionesVigentes(documentoId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: suma(retencionesRecibidas.monto) })
      .from(retencionesRecibidas)
      .where(and(eq(retencionesRecibidas.documentoId, documentoId), eq(retencionesRecibidas.estado, 'vigente')));
    return aCentavos(fila!.total);
  }
}
