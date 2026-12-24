import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaParaElEvento } from '../../dominio/eventos-de-planilla.js';

/** El descuento de una línea, sin depender de lo que vea quien aprueba (RLS). */
export interface DelDescuento {
  descuentoId: string;
  clase: string;
  beneficiario: string | null;
}

/** Lo que la línea toma de su descuento de origen para el evento contable. */
export function delDescuentoDe(delDescuento: DelDescuento | undefined, referencias: ReadonlyMap<string, string>) {
  if (!delDescuento) return { descuentoId: null, beneficiarioTerceroId: null, claseDeDescuento: null };
  return {
    descuentoId: delDescuento.descuentoId,
    beneficiarioTerceroId: delDescuento.beneficiario,
    claseDeDescuento: delDescuento.clase as LineaParaElEvento['claseDeDescuento'],
    referenciaDeEmbargo: referencias.get(delDescuento.descuentoId) ?? null,
  };
}

/** La referencia guardada de cada embargo, sin depender del alcance de quien aprueba o anula. */
export async function referenciasDeEmbargo(ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const lista = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<{ descuento_id: string; referencia: string }>(
    sql`select * from planilla.referencias_de_embargo(array[${lista}]::uuid[])`,
  );
  return new Map(rows.map((fila) => [fila.descuento_id, fila.referencia]));
}
