import { and, eq, gte, isNull, or, sql } from 'drizzle-orm';
import { momentoDeRegistro } from '../../../core/base-datos/momento-de-registro.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HechoDeDinero, RetencionQueNosHacen } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { documentoCuentaEnReportes } from './documentos-en-reportes.js';
import { documentos } from './documentos.tablas.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

/** La nota de crédito resta. */
const signo = sql`(case when ${documentos.tipo} = 'nota_de_credito' then -1 else 1 end)`;
/** En lo vendido también resta la nota de abono (devolución o descuento). */
const signoDeLoVendido = sql`(case when ${documentos.tipo} in ('nota_de_credito', 'nota_de_abono') then -1 else 1 end)`;
/** Como en el libro y el ISR: la nota de abono y la factura especial no son ingreso, total ni débito. */
const causaImpuesto = sql`${documentos.tipo} not in ('nota_de_abono', 'factura_especial_recibida')`;
const delImpuesto = (columna: unknown) =>
  sql<string>`(case when ${causaImpuesto} then ${signo} * ${columna} else 0 end)::numeric(14, 2)::text`;
const vendido = sql<string>`(${signoDeLoVendido} * (${documentos.total} - ${documentos.iva}))::numeric(14, 2)::text`;

/** Cada documento vigente, en quetzales. El recibo solo cuenta si la empresa no está afiliada al IVA. */
export async function ventasFacturadas(desde: string): Promise<HechoDeDinero[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: documentos.id,
      registradoEn: momentoDeRegistro(documentos.creadoEn),
      corrigeId: documentos.documentoAfectadoId,
      mes: sql<string>`to_char(${documentos.fechaEmision}, 'YYYY-MM-01')`,
      total: delImpuesto(documentos.total),
      iva: delImpuesto(documentos.iva),
      exportado: delImpuesto(documentos.exportacion),
      vendido,
    })
    .from(documentos)
    .where(and(eq(documentos.estado, 'vigente'), gte(documentos.fechaEmision, desde), documentoCuentaEnReportes()));
  return filas.map(({ total, iva, exportado, vendido: consumido, ...fila }) => ({
    ...fila,
    clase: 'venta',
    baseCentavos: aCentavos(total) - aCentavos(iva),
    ivaCentavos: aCentavos(iva),
    totalCentavos: aCentavos(total),
    consumeCentavos: aCentavos(consumido),
    exportacionCentavos: aCentavos(exportado),
  }));
}

/**
 * Lo que los clientes retienen o se espera que retengan: desde el mes dado y, de cualquier mes, lo que aún no se ha
 * descontado de un cobro (lo que se cobre será menor).
 */
export async function retencionesDeClientes(desde: string): Promise<RetencionQueNosHacen[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(retencionesRecibidas)
    .where(
      and(
        eq(retencionesRecibidas.estado, 'vigente'),
        or(
          gte(retencionesRecibidas.periodoDeAplicacion, desde),
          and(isNull(retencionesRecibidas.cobroId), isNull(retencionesRecibidas.bajaSinCarteraId)),
        ),
      ),
    );
  return filas.map((fila) => ({
    mes: `${fila.periodoDeAplicacion.slice(0, 7)}-01`,
    impuesto: fila.impuesto,
    centavos: aCentavos(fila.monto),
    documentoDeVentaId: fila.documentoId,
    pendienteDeCobro: fila.cobroId === null && fila.bajaSinCarteraId === null,
  }));
}
