import { and, asc, eq, gte, lt, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RegistrosPorFechaDeInicio } from '../../aplicacion/puertos/puertos-de-fecha-de-inicio.js';
import { documentoCuentaEnReportes } from './documentos-en-reportes.js';
import { documentos } from './documentos.tablas.js';
import { retencionesRecibidas as retenciones } from './retenciones-recibidas.tablas.js';

const MUESTRA = 5;
const total = sql<number>`count(*) over ()::int`;

const conTotal = <T extends { total: number }>(filas: T[]) => ({
  cantidad: filas[0]?.total ?? 0,
  muestra: filas.map(({ total: _total, ...fila }) => fila),
});

/** Las revisiones del cambio de la fecha de inicio en PostgreSQL. */
export class RegistrosPorFechaDeInicioDrizzle implements RegistrosPorFechaDeInicio {
  async documentosAntesDe(fecha: string) {
    const [fila] = await transaccionEnCurso()
      .select({
        cantidad: sql<number>`count(*)::int`,
        primera: sql<string | null>`min(${documentos.fechaEmision})::text`,
      })
      .from(documentos)
      .where(
        and(
          lt(documentos.fechaEmision, fecha),
          documentoCuentaEnReportes(),
          sql`(${documentos.estado} = 'vigente' or ${documentos.causaDeAnulacion} = 'fel_anulada_en_la_sat')`,
        ),
      );
    return { cantidad: fila?.cantidad ?? 0, primera: fila?.primera ?? null };
  }

  async notasConFacturaDesde(fecha: string) {
    const filas = await transaccionEnCurso()
      .select({ id: documentos.id, serie: documentos.serie, numero: documentos.numero, total })
      .from(documentos)
      .where(and(eq(documentos.estado, 'vigente'), gte(documentos.facturaAnteriorFecha, fecha)))
      .orderBy(asc(documentos.facturaAnteriorFecha), asc(documentos.id))
      .limit(MUESTRA);
    return conTotal(filas);
  }

  async retencionesDeSaldoInicialDesde(fecha: string) {
    const filas = await transaccionEnCurso()
      .select({
        id: retenciones.id,
        referencia: retenciones.referenciaDeSaldoInicial,
        fecha: sql<string>`${retenciones.fechaDeSaldoInicial}::text`,
        total,
      })
      .from(retenciones)
      .where(
        and(
          eq(retenciones.origen, 'saldo_inicial'),
          eq(retenciones.estado, 'vigente'),
          gte(retenciones.fechaDeSaldoInicial, fecha),
        ),
      )
      .orderBy(asc(retenciones.fechaDeSaldoInicial), asc(retenciones.id))
      .limit(MUESTRA);
    return conTotal(filas);
  }
}
