import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import { renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';

/** Lo que esos movimientos ya tienen ligado a la línea: cantidad en la unidad base y centavos facturados. */
export async function ligadoDeLosMovimientos(lineaId: string, movimientoIds: readonly string[]) {
  const [suma] = await transaccionEnCurso()
    .select({
      cantidad: sql<string>`coalesce(sum(${ligados.cantidad}), 0)`,
      facturado: sql<string>`coalesce(sum(${ligados.costoFacturado}), 0)`,
    })
    .from(ligados)
    .where(
      and(
        eq(ligados.lineaDeDocumentoId, lineaId),
        inArray(ligados.movimientoId, [...movimientoIds]),
        eq(ligados.vigente, true),
      ),
    );
  return { cantidad: aDiezmilesimas(suma!.cantidad), centavos: aCentavosEnteros(suma!.facturado) };
}
