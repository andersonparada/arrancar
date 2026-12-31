import { and, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Excepcion, RepositorioDeFacturas } from '../../aplicacion/puertos/facturas.js';
import { aCentavos, deCentavos } from '../../dominio/liga-con-factura.js';
import { excepciones } from './excepciones.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { versionesDeOrdenes } from './versiones.tablas.js';

export async function excepcionesDe(ordenIds: readonly string[]): Promise<Excepcion[]> {
  if (ordenIds.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select()
    .from(excepciones)
    .where(and(inArray(excepciones.ordenId, [...ordenIds]), eq(excepciones.vigente, true)));
  return filas.map(({ ordenId, documentoDeCompraId, clase, monto }) => ({
    ordenId,
    documentoDeCompraId,
    clase,
    monto: aCentavos(monto),
  }));
}

export async function guardarExcepcion({ monto, ...excepcion }: Parameters<RepositorioDeFacturas['aceptar']>[0]) {
  await transaccionEnCurso()
    .insert(excepciones)
    .values({ ...excepcion, monto: deCentavos(monto), empresaId: deLaTransaccion.empresa() });
}

export async function apagarExcepcionesDe(documentoId: string): Promise<void> {
  await transaccionEnCurso()
    .update(excepciones)
    .set({ vigente: false })
    .where(and(eq(excepciones.documentoDeCompraId, documentoId), eq(excepciones.vigente, true)));
}

/** La creó, corrigió o envió esa persona. */
export async function esPropiaDe(ordenId: string, usuarioId: string): Promise<boolean> {
  const filas = await transaccionEnCurso()
    .select({ id: ordenes.id })
    .from(ordenes)
    .where(
      and(
        eq(ordenes.id, ordenId),
        sql`(${ordenes.creadoPor} = ${usuarioId} or exists (select 1 from ${versionesDeOrdenes}
          where ${versionesDeOrdenes.ordenId} = ${ordenId} and ${versionesDeOrdenes.creadoPor} = ${usuarioId}))`,
      ),
    );
  return filas.length > 0;
}
