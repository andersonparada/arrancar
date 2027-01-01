import { and, asc, eq, getTableColumns, lt, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FacturaDeOtroMes } from '../../dominio/libro/factura-de-otro-mes.js';
import { documentoCuentaEnReportes } from './documentos-en-reportes.js';
import { documentos } from './documentos.tablas.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';

/** El mes de la factura que vale ante la SAT: la sustituta o, sin ella, la del documento. */
export const mesDeLaFactura = sql`date_trunc('month', coalesce(${documentos.sustitutaFecha}, ${documentos.fechaEmision}))::date`;

type Fila = typeof documentos.$inferSelect;

const sustitutaDe = (d: Fila, enLaSat: boolean): FacturaDeOtroMes['sustituta'] =>
  d.sustitutaAutorizacionFel
    ? {
        ...{ serie: d.sustitutaSerie!, numero: d.sustitutaNumero!, enLaSat },
        ...{ autorizacion: d.sustitutaAutorizacionFel, fecha: d.sustitutaFecha! },
      }
    : null;

/** Lo importado de la SAT sobre la factura que vale, si allá está vigente. */
const vigenteEnLaSat = and(
  eq(dteEmitidos.empresaId, documentos.empresaId),
  eq(dteEmitidos.estadoSat, 'vigente'),
  sql`${dteEmitidos.autorizacionFel} = coalesce(${documentos.sustitutaAutorizacionFel}, ${documentos.autorizacionFel})`,
);

/** Las vigentes que tocan el `periodo` desde un lado u otro: su IVA es de él y la factura no, o al revés. */
export async function facturasDeOtroMes(periodo: string): Promise<FacturaDeOtroMes[]> {
  const filas = await transaccionEnCurso()
    .select({ ...getTableColumns(documentos), ivaEnLaSat: dteEmitidos.iva })
    .from(documentos)
    .leftJoin(dteEmitidos, vigenteEnLaSat)
    .where(
      and(
        eq(documentos.estado, 'vigente'),
        documentoCuentaEnReportes(),
        or(
          and(eq(documentos.periodo, periodo), sql`${mesDeLaFactura} <> ${periodo}::date`),
          and(lt(documentos.periodo, periodo), sql`${mesDeLaFactura} = ${periodo}::date`),
        ),
      ),
    )
    .orderBy(asc(documentos.fechaEmision), asc(documentos.serie), asc(documentos.numero));
  return filas.map((d) => ({
    ...{ periodo: d.periodo, serie: d.serie, numero: d.numero, fechaEmision: d.fechaEmision },
    ...{ iva: aCentavos(d.iva), sustituta: sustitutaDe(d, d.ivaEnLaSat !== null) },
    ivaEnLaSat: d.ivaEnLaSat === null ? null : aCentavos(d.ivaEnLaSat),
  }));
}
