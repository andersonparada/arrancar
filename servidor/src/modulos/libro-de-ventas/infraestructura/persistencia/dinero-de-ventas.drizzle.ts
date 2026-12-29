import { and, eq, gte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HechoDeDinero, RetencionQueNosHacen } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { documentos } from './documentos.tablas.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

/** La nota de crédito resta. */
const signo = sql`(case when ${documentos.tipo} = 'nota_de_credito' then -1 else 1 end)`;
const suma = (columna: unknown) => sql<string>`coalesce(sum(${signo} * ${columna}), 0)::numeric(14, 2)::text`;
const mes = sql<string>`to_char(${documentos.fechaEmision}, 'YYYY-MM-01')`;

/** Lo vendido y facturado por mes, en quetzales. */
export async function ventasFacturadas(desde: string): Promise<HechoDeDinero[]> {
  const filas = await transaccionEnCurso()
    .select({ mes, total: suma(documentos.total), iva: suma(documentos.iva), exportado: suma(documentos.exportacion) })
    .from(documentos)
    .where(and(eq(documentos.estado, 'vigente'), gte(documentos.fechaEmision, desde)))
    .groupBy(mes);
  return filas.map((fila) => ({
    clase: 'venta',
    mes: fila.mes,
    baseCentavos: aCentavos(fila.total) - aCentavos(fila.iva),
    ivaCentavos: aCentavos(fila.iva),
    totalCentavos: aCentavos(fila.total),
    exportacionCentavos: aCentavos(fila.exportado),
  }));
}

/** Lo que los clientes retienen o se espera que retengan, desde el mes dado. */
export async function retencionesDeClientes(desde: string): Promise<RetencionQueNosHacen[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(retencionesRecibidas)
    .where(and(eq(retencionesRecibidas.estado, 'vigente'), gte(retencionesRecibidas.periodoDeAplicacion, desde)));
  return filas.map((fila) => ({
    mes: `${fila.periodoDeAplicacion.slice(0, 7)}-01`,
    impuesto: fila.impuesto,
    centavos: aCentavos(fila.monto),
    documentoDeVentaId: fila.documentoId,
    pendienteDeCobro: fila.cobroId === null && fila.bajaSinCarteraId === null,
  }));
}
